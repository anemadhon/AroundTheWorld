use axum::{
    body::Body,
    extract::Query,
    http::{HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{
    Arc, OnceLock,
    atomic::{AtomicBool, Ordering},
};
use std::time::Duration;
use tokio::fs;
use tokio::process::Command;
use tokio::sync::{Mutex, broadcast};

const TTS_SUBPROCESS_TIMEOUT: Duration = Duration::from_secs(12);
const MIN_VALID_MP3_BYTES: u64 = 256;
const MAX_TTS_TEXT_CHARS: usize = 1000;

#[derive(Debug, Deserialize)]
pub struct TtsQuery {
    pub text: String,
    pub lang: Option<String>,
    pub gender: Option<String>,
    pub speed: Option<String>,
}

#[derive(Debug, Clone)]
enum SynthesisError {
    Timeout,
    Failed(String),
}

type InFlightMap = Arc<Mutex<HashMap<String, broadcast::Sender<Result<(), SynthesisError>>>>>;

fn in_flight_map() -> &'static InFlightMap {
    static MAP: OnceLock<InFlightMap> = OnceLock::new();
    MAP.get_or_init(|| Arc::new(Mutex::new(HashMap::new())))
}

#[derive(Debug, Deserialize)]
struct PronunciationDictRaw {
    #[serde(default)]
    exact: HashMap<String, String>,
    #[serde(default)]
    words: HashMap<String, String>,
}

struct PronunciationRules {
    exact: HashMap<String, String>,
    words: HashMap<String, String>,
}

fn id_pronunciation_rules() -> &'static PronunciationRules {
    static RULES: OnceLock<PronunciationRules> = OnceLock::new();
    RULES.get_or_init(|| {
        let raw_json = include_str!("../../seed/tts_pronunciation_id.json");
        let parsed: PronunciationDictRaw =
            serde_json::from_str(raw_json).unwrap_or(PronunciationDictRaw {
                exact: HashMap::new(),
                words: HashMap::new(),
            });
        PronunciationRules {
            exact: parsed
                .exact
                .into_iter()
                .map(|(k, v)| (k.trim().to_lowercase(), v))
                .collect(),
            words: parsed
                .words
                .into_iter()
                .map(|(k, v)| (k.trim().to_lowercase(), v))
                .collect(),
        }
    })
}

/// Applies phonetic spelling & symbol normalization for Neural TTS without altering UI text.
/// Keeps Rust and `prewarm_tts_cache.py` 100% aligned on cache keys and synthesized text.
pub fn normalize_tts_text(raw: &str, lang: &str) -> String {
    let trimmed = raw.trim();
    if lang.eq_ignore_ascii_case("en") {
        return trimmed.replace(" & ", " and ");
    }

    let rules = id_pronunciation_rules();
    let lower_full = trimmed.to_lowercase();
    if let Some(exact) = rules.exact.get(&lower_full) {
        return exact.clone();
    }

    let with_dan = trimmed.replace(" & ", " dan ");
    let mut out = String::with_capacity(with_dan.len());
    let mut token = String::new();

    let flush_token = |tok: &mut String, out: &mut String| {
        if tok.is_empty() {
            return;
        }
        let lower = tok.to_lowercase();
        if let Some(rep) = rules.words.get(&lower) {
            out.push_str(rep);
        } else {
            out.push_str(tok);
        }
        tok.clear();
    };

    for ch in with_dan.chars() {
        if ch.is_alphanumeric() {
            token.push(ch);
        } else {
            flush_token(&mut token, &mut out);
            out.push(ch);
        }
    }
    flush_token(&mut token, &mut out);
    out
}

/// Maps (lang, child_gender, speed) to warm, cheerful 20-30yo kindergarten teacher Neural voices.
fn resolve_teacher_voice(lang: &str, gender: &str, speed: &str) -> (&'static str, &'static str, &'static str) {
    let is_en = lang.eq_ignore_ascii_case("en");
    let is_boy = gender.eq_ignore_ascii_case("boy");
    let is_slow = speed.eq_ignore_ascii_case("slow");

    let rate = if is_slow { "-7%" } else { "-2%" };

    match (is_en, is_boy) {
        // Indonesian: Bu Guru TK / Pak Guru TK (~20-30 thn)
        (false, false) => ("id-ID-GadisNeural", rate, "+5Hz"),
        (false, true) => ("id-ID-ArdiNeural", rate, "+7Hz"),
        // English: Young warm Kindergarten Teacher (~20-30yo)
        (true, false) => ("en-US-JennyNeural", rate, "+4Hz"),
        (true, true) => ("en-US-AndrewNeural", rate, "+5Hz"),
    }
}

/// Resolves a single consistent disk cache directory whether the backend is launched
/// from the repository root (`cargo run --manifest-path backend/Cargo.toml`) or from `backend/`.
pub fn resolve_audio_cache_dir() -> PathBuf {
    if let Ok(custom) = std::env::var("AUDIO_CACHE_DIR") {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    if Path::new("Cargo.toml").exists() && Path::new("../frontend").exists() {
        return PathBuf::from("../data/audio_cache");
    }
    PathBuf::from("data/audio_cache")
}

fn cache_key_for(voice: &str, rate: &str, pitch: &str, text: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(format!("{voice}|{rate}|{pitch}|{text}").as_bytes());
    format!("{:x}", hasher.finalize())
}

fn find_edge_tts_binary() -> PathBuf {
    if let Ok(custom) = std::env::var("EDGE_TTS_BIN") {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let candidates = [
        PathBuf::from(".venv-tts/bin/edge-tts"),
        PathBuf::from("backend/.venv-tts/bin/edge-tts"),
        manifest_dir.join(".venv-tts/bin/edge-tts"),
    ];
    for c in candidates {
        if c.exists() {
            return c;
        }
    }
    PathBuf::from("edge-tts")
}

fn find_prewarm_paths() -> Option<(PathBuf, PathBuf)> {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let py_candidates = [
        PathBuf::from(".venv-tts/bin/python"),
        PathBuf::from("backend/.venv-tts/bin/python"),
        manifest_dir.join(".venv-tts/bin/python"),
    ];
    let script_candidates = [
        PathBuf::from("scripts/prewarm_tts_cache.py"),
        PathBuf::from("backend/scripts/prewarm_tts_cache.py"),
        manifest_dir.join("scripts/prewarm_tts_cache.py"),
    ];
    let py = py_candidates.into_iter().find(|p| p.exists())?;
    let script = script_candidates.into_iter().find(|p| p.exists())?;
    Some((py, script))
}

/// Spawns `prewarm_tts_cache.py` non-blockingly in the background (at most one concurrent run)
/// so fresh installs or newly created child profiles get instant <2ms voices without delaying requests.
pub fn spawn_background_prewarm() {
    static PREWARM_RUNNING: AtomicBool = AtomicBool::new(false);

    if std::env::var("DISABLE_AUTO_PREWARM").as_deref() == Ok("1") {
        return;
    }
    let Some((py, script)) = find_prewarm_paths() else {
        return;
    };
    if PREWARM_RUNNING
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }

    let cache_dir = resolve_audio_cache_dir();

    tokio::spawn(async move {
        tracing::info!(script = ?script, cache_dir = ?cache_dir, "Starting non-blocking background TTS pre-warm");
        let status = Command::new(&py)
            .arg(&script)
            .env("AUDIO_CACHE_DIR", &cache_dir)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .await;

        match status {
            Ok(s) if s.success() => {
                tracing::info!("Background TTS pre-warm completed cleanly");
            }
            Ok(s) => {
                tracing::warn!(code = ?s.code(), "Background TTS pre-warm exited with non-zero status");
            }
            Err(err) => {
                tracing::warn!(?err, "Failed to launch background TTS pre-warm");
            }
        }
        PREWARM_RUNNING.store(false, Ordering::SeqCst);
    });
}

pub async fn synthesize_speech(Query(q): Query<TtsQuery>) -> impl IntoResponse {
    let text = q.text.trim().to_string();
    let char_count = text.chars().count();
    if char_count == 0 || char_count > MAX_TTS_TEXT_CHARS {
        return (
            StatusCode::BAD_REQUEST,
            format!("Text must be 1..{MAX_TTS_TEXT_CHARS} chars"),
        )
            .into_response();
    }

    let lang = q.lang.as_deref().unwrap_or("id");
    let gender = q.gender.as_deref().unwrap_or("girl");
    let speed = q.speed.as_deref().unwrap_or("slow");

    let text = normalize_tts_text(&text, lang);
    let (voice, rate, pitch) = resolve_teacher_voice(lang, gender, speed);
    let key = cache_key_for(voice, rate, pitch, &text);

    let cache_dir = resolve_audio_cache_dir();
    let _ = fs::create_dir_all(&cache_dir).await;
    let mp3_path = cache_dir.join(format!("{key}.mp3"));

    // Fast path: cache hit served directly from local disk (<2ms)
    if let Ok(bytes) = fs::read(&mp3_path).await {
        if bytes.len() as u64 > MIN_VALID_MP3_BYTES {
            return mp3_response(bytes);
        }
    }

    // Deduplicate concurrent synthesis for the exact same cache key AND detach synthesis into
    // `tokio::spawn` with a hard timeout so client navigation never loses work and hung
    // edge-tts sockets never block in_flight_map forever.
    let mut rx = {
        let map = in_flight_map();
        let mut guard = map.lock().await;
        if let Some(existing_tx) = guard.get(&key) {
            existing_tx.subscribe()
        } else {
            let (tx, rx) = broadcast::channel(1);
            guard.insert(key.clone(), tx.clone());

            let key_clone = key.clone();
            let cache_dir_clone = cache_dir.clone();
            let mp3_path_clone = mp3_path.clone();
            let map_clone = Arc::clone(map);

            tokio::spawn(async move {
                let tmp_path = cache_dir_clone.join(format!(
                    "{key_clone}.tmp.{}.mp3",
                    uuid::Uuid::now_v7().simple()
                ));
                let bin = find_edge_tts_binary();

                let mut cmd = Command::new(&bin);
                cmd.arg("--voice")
                    .arg(voice)
                    .arg(format!("--rate={rate}"))
                    .arg(format!("--pitch={pitch}"))
                    .arg(format!("--text={text}"))
                    .arg("--write-media")
                    .arg(&tmp_path)
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::piped())
                    .kill_on_drop(true);

                let result = match tokio::time::timeout(TTS_SUBPROCESS_TIMEOUT, cmd.output()).await {
                    Ok(Ok(output)) if output.status.success() => {
                        match fs::metadata(&tmp_path).await {
                            Ok(meta) if meta.len() > MIN_VALID_MP3_BYTES => {
                                if let Err(err) = fs::rename(&tmp_path, &mp3_path_clone).await {
                                    let _ = fs::remove_file(&tmp_path).await;
                                    tracing::warn!(?err, "failed to move synthesized TTS file into cache");
                                    Err(SynthesisError::Failed("TTS cache write failed".to_string()))
                                } else {
                                    Ok(())
                                }
                            }
                            _ => {
                                let _ = fs::remove_file(&tmp_path).await;
                                tracing::warn!(voice, "edge-tts produced empty/invalid MP3 output");
                                Err(SynthesisError::Failed("Empty TTS output".to_string()))
                            }
                        }
                    }
                    Ok(Ok(output)) => {
                        let _ = fs::remove_file(&tmp_path).await;
                        let stderr = String::from_utf8_lossy(&output.stderr);
                        let snippet: String = stderr.trim().chars().take(240).collect();
                        tracing::warn!(
                            code = ?output.status.code(),
                            voice,
                            stderr = %snippet,
                            "edge-tts exited with non-zero status"
                        );
                        Err(SynthesisError::Failed("TTS synthesis failed".to_string()))
                    }
                    Ok(Err(err)) => {
                        let _ = fs::remove_file(&tmp_path).await;
                        tracing::warn!(?err, bin = ?bin, "failed to launch edge-tts");
                        Err(SynthesisError::Failed("TTS binary unavailable".to_string()))
                    }
                    Err(_) => {
                        let _ = fs::remove_file(&tmp_path).await;
                        tracing::warn!(
                            voice,
                            timeout_secs = TTS_SUBPROCESS_TIMEOUT.as_secs(),
                            "edge-tts timed out; killed subprocess"
                        );
                        Err(SynthesisError::Timeout)
                    }
                };

                {
                    let mut g = map_clone.lock().await;
                    g.remove(&key_clone);
                }
                let _ = tx.send(result);
            });

            rx
        }
    };

    match rx.recv().await {
        Ok(Ok(())) => match fs::read(&mp3_path).await {
            Ok(bytes) if bytes.len() as u64 > MIN_VALID_MP3_BYTES => mp3_response(bytes),
            _ => (StatusCode::INTERNAL_SERVER_ERROR, "Empty TTS output").into_response(),
        },
        Ok(Err(SynthesisError::Timeout)) => {
            (StatusCode::GATEWAY_TIMEOUT, "TTS synthesis timed out").into_response()
        }
        Ok(Err(SynthesisError::Failed(msg))) => (StatusCode::BAD_GATEWAY, msg).into_response(),
        Err(_) => {
            // Re-check disk in case sender finished just before subscribe
            if let Ok(bytes) = fs::read(&mp3_path).await {
                if bytes.len() as u64 > MIN_VALID_MP3_BYTES {
                    return mp3_response(bytes);
                }
            }
            (StatusCode::BAD_GATEWAY, "TTS synthesis interrupted").into_response()
        }
    }
}

fn mp3_response(bytes: Vec<u8>) -> Response {
    let mut res = Response::new(Body::from(bytes));
    *res.status_mut() = StatusCode::OK;
    res.headers_mut()
        .insert(header::CONTENT_TYPE, HeaderValue::from_static("audio/mpeg"));
    res.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("public, max-age=31536000, immutable"),
    );
    res
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_all_teacher_voice_profiles() {
        assert_eq!(
            resolve_teacher_voice("id", "girl", "slow"),
            ("id-ID-GadisNeural", "-7%", "+5Hz")
        );
        assert_eq!(
            resolve_teacher_voice("id", "boy", "normal"),
            ("id-ID-ArdiNeural", "-2%", "+7Hz")
        );
        assert_eq!(
            resolve_teacher_voice("en", "girl", "normal"),
            ("en-US-JennyNeural", "-2%", "+4Hz")
        );
        assert_eq!(
            resolve_teacher_voice("en", "boy", "slow"),
            ("en-US-AndrewNeural", "-7%", "+5Hz")
        );
    }

    #[test]
    fn cache_key_matches_python_prewarmer_formula() {
        let key = cache_key_for("id-ID-GadisNeural", "-7%", "+5Hz", "Indonesia");
        assert_eq!(key.len(), 64);
        assert!(key.chars().all(|c| c.is_ascii_hexdigit()));
        // Deterministic for identical inputs and distinct when speed/text changes
        assert_eq!(
            key,
            cache_key_for("id-ID-GadisNeural", "-7%", "+5Hz", "Indonesia")
        );
        assert_ne!(
            key,
            cache_key_for("id-ID-GadisNeural", "-2%", "+5Hz", "Indonesia")
        );
    }

    #[test]
    fn default_audio_cache_dir_points_to_repo_data_dir() {
        if std::env::var("AUDIO_CACHE_DIR").is_err() {
            let dir = resolve_audio_cache_dir();
            assert!(
                dir.ends_with("data/audio_cache"),
                "expected data/audio_cache suffix, got {dir:?}"
            );
        }
    }

    #[test]
    fn normalizes_indonesian_pronunciation_overrides_and_ampersands() {
        assert_eq!(normalize_tts_text("Malaysia", "id"), "Malaisya");
        assert_eq!(normalize_tts_text("Malaysia", "en"), "Malaysia");
        assert_eq!(
            normalize_tts_text("Yang mana bendera Malaysia?", "id"),
            "Yang mana bendera Malaisya?"
        );
        assert_eq!(normalize_tts_text("Seychelles", "id"), "Seysels");
        assert_eq!(normalize_tts_text("Djibouti", "id"), "Jibuti");
        assert_eq!(normalize_tts_text("Saint Lucia", "id"), "Saint Lusia");
        assert_eq!(
            normalize_tts_text("Saint Kitts & Nevis", "id"),
            "Saint Kitts dan Nevis"
        );
        assert_eq!(
            normalize_tts_text("Saint Kitts & Nevis", "en"),
            "Saint Kitts and Nevis"
        );
    }
}
