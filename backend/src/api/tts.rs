use axum::{
    body::Body,
    extract::Query,
    http::{HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use tokio::fs;
use tokio::process::Command;

#[derive(Debug, Deserialize)]
pub struct TtsQuery {
    pub text: String,
    pub lang: Option<String>,
    pub gender: Option<String>,
    pub speed: Option<String>,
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

pub async fn synthesize_speech(Query(q): Query<TtsQuery>) -> impl IntoResponse {
    let text = q.text.trim();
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

    // Cache hit: serve immediately from disk!
    if let Ok(bytes) = fs::read(&mp3_path).await {
        if !bytes.is_empty() {
            return mp3_response(bytes);
        }
    }

    let tmp_path = cache_dir.join(format!("{key}.tmp.{}.mp3", uuid::Uuid::now_v7().simple()));
    let bin = find_edge_tts_binary();

    let status = Command::new(&bin)
        .arg("--voice")
        .arg(voice)
        .arg(format!("--rate={rate}"))
        .arg(format!("--pitch={pitch}"))
        .arg("--text")
        .arg(text)
        .arg("--write-media")
        .arg(&tmp_path)
        .status()
        .await;

    match status {
        Ok(s) if s.success() => {
            let _ = fs::rename(&tmp_path, &mp3_path).await;
            match fs::read(&mp3_path).await {
                Ok(bytes) if !bytes.is_empty() => mp3_response(bytes),
                _ => (StatusCode::INTERNAL_SERVER_ERROR, "Empty TTS output").into_response(),
            }
        }
        Ok(s) => {
            let _ = fs::remove_file(&tmp_path).await;
            tracing::warn!(code = ?s.code(), voice, "edge-tts exited with non-zero status");
            (StatusCode::BAD_GATEWAY, "TTS synthesis failed").into_response()
        }
        Err(err) => {
            let _ = fs::remove_file(&tmp_path).await;
            tracing::warn!(?err, bin = ?bin, "failed to launch edge-tts");
            (StatusCode::SERVICE_UNAVAILABLE, "TTS binary unavailable").into_response()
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
