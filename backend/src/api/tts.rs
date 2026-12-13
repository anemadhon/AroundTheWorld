use axum::{
    body::Body,
    extract::Query,
    http::{HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::{
    Arc, OnceLock,
    atomic::{AtomicBool, Ordering},
};
use tokio::fs;
use tokio::process::Command;
use tokio::sync::{Mutex, broadcast};

#[derive(Debug, Deserialize)]
pub struct TtsQuery {
    pub text: String,
    pub lang: Option<String>,
    pub gender: Option<String>,
    pub speed: Option<String>,
}

type InFlightMap = Arc<Mutex<HashMap<String, broadcast::Sender<Result<(), String>>>>>;

fn in_flight_map() -> &'static InFlightMap {
    static MAP: OnceLock<InFlightMap> = OnceLock::new();
    MAP.get_or_init(|| Arc::new(Mutex::new(HashMap::new())))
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

fn find_edge_tts_binary() -> PathBuf {
    if let Ok(custom) = std::env::var("EDGE_TTS_BIN") {
        return PathBuf::from(custom);
    }
    let candidates = [
        PathBuf::from(".venv-tts/bin/edge-tts"),
        PathBuf::from("backend/.venv-tts/bin/edge-tts"),
        PathBuf::from("/Users/macbook/madhon/rnd/AroundTheWorld/backend/.venv-tts/bin/edge-tts"),
    ];
    for c in candidates {
        if c.exists() {
            return c;
        }
    }
    PathBuf::from("edge-tts")
}

fn find_prewarm_paths() -> Option<(PathBuf, PathBuf)> {
    let py_candidates = [
        PathBuf::from(".venv-tts/bin/python"),
        PathBuf::from("backend/.venv-tts/bin/python"),
        PathBuf::from("/Users/macbook/madhon/rnd/AroundTheWorld/backend/.venv-tts/bin/python"),
    ];
    let script_candidates = [
        PathBuf::from("scripts/prewarm_tts_cache.py"),
        PathBuf::from("backend/scripts/prewarm_tts_cache.py"),
        PathBuf::from("/Users/macbook/madhon/rnd/AroundTheWorld/backend/scripts/prewarm_tts_cache.py"),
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

    tokio::spawn(async move {
        tracing::info!(script = ?script, "Starting non-blocking background TTS pre-warm");
        let status = Command::new(&py)
            .arg(&script)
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
    if text.is_empty() || text.len() > 500 {
        return (StatusCode::BAD_REQUEST, "Text must be 1..500 chars").into_response();
    }

    let lang = q.lang.as_deref().unwrap_or("id");
    let gender = q.gender.as_deref().unwrap_or("girl");
    let speed = q.speed.as_deref().unwrap_or("slow");

    let (voice, rate, pitch) = resolve_teacher_voice(lang, gender, speed);

    let mut hasher = Sha256::new();
    hasher.update(format!("{voice}|{rate}|{pitch}|{text}").as_bytes());
    let key = format!("{:x}", hasher.finalize());

    let cache_dir = PathBuf::from(
        std::env::var("AUDIO_CACHE_DIR").unwrap_or_else(|_| "data/audio_cache".to_string()),
    );
    let _ = fs::create_dir_all(&cache_dir).await;
    let mp3_path = cache_dir.join(format!("{key}.mp3"));

    // Fast path: cache hit served directly from local disk (<2ms)
    if let Ok(bytes) = fs::read(&mp3_path).await {
        if !bytes.is_empty() {
            return mp3_response(bytes);
        }
    }

    // Deduplicate concurrent synthesis for the exact same cache key AND detach synthesis into
    // `tokio::spawn` so client navigation/abort NEVER loses a half-finished download!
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

                let result = match Command::new(&bin)
                    .arg("--voice")
                    .arg(voice)
                    .arg(format!("--rate={rate}"))
                    .arg(format!("--pitch={pitch}"))
                    .arg("--text")
                    .arg(&text)
                    .arg("--write-media")
                    .arg(&tmp_path)
                    .status()
                    .await
                {
                    Ok(s) if s.success() => match fs::metadata(&tmp_path).await {
                        Ok(meta) if meta.len() > 0 => {
                            let _ = fs::rename(&tmp_path, &mp3_path_clone).await;
                            Ok(())
                        }
                        _ => {
                            let _ = fs::remove_file(&tmp_path).await;
                            Err("Empty TTS output".to_string())
                        }
                    },
                    Ok(s) => {
                        let _ = fs::remove_file(&tmp_path).await;
                        tracing::warn!(code = ?s.code(), voice, "edge-tts exited with non-zero status");
                        Err("TTS synthesis failed".to_string())
                    }
                    Err(err) => {
                        let _ = fs::remove_file(&tmp_path).await;
                        tracing::warn!(?err, bin = ?bin, "failed to launch edge-tts");
                        Err("TTS binary unavailable".to_string())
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
            Ok(bytes) if !bytes.is_empty() => mp3_response(bytes),
            _ => (StatusCode::INTERNAL_SERVER_ERROR, "Empty TTS output").into_response(),
        },
        Ok(Err(msg)) => (StatusCode::BAD_GATEWAY, msg).into_response(),
        Err(_) => {
            // Re-check disk in case sender finished just before subscribe
            if let Ok(bytes) = fs::read(&mp3_path).await {
                if !bytes.is_empty() {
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
