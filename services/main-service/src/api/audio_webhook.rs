use crate::models::Gender;
use serde::Serialize;
use std::sync::OnceLock;
use std::time::Duration;

#[derive(Serialize)]
struct PrewarmChildPayload {
    nickname: String,
    gender: &'static str,
    age_years: u8,
}

fn http_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .timeout(Duration::from_secs(3))
            .build()
            .expect("failed to build reqwest client")
    })
}

pub fn resolve_audio_service_url() -> Option<String> {
    if std::env::var("DISABLE_AUTO_PREWARM").as_deref() == Ok("1") {
        return None;
    }
    let raw = std::env::var("AUDIO_SERVICE_URL")
        .unwrap_or_else(|_| "http://127.0.0.1:8788".to_string());
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty()
        || trimmed.eq_ignore_ascii_case("disabled")
        || trimmed.eq_ignore_ascii_case("off")
    {
        return None;
    }
    Some(trimmed.to_string())
}

/// Fires a non-blocking webhook to the standalone `audio-service` when a new child profile is created
/// so personalized greetings & voice profiles warm up in the background with zero impact on main API latency.
pub fn trigger_child_prewarm(nickname: String, gender: &Gender, age_years: u8) {
    let Some(base_url) = resolve_audio_service_url() else {
        return;
    };

    let endpoint = format!("{base_url}/v1/prewarm");
    let payload = PrewarmChildPayload {
        nickname,
        gender: match gender {
            Gender::Boy => "boy",
            Gender::Girl | Gender::Unspecified => "girl",
        },
        age_years,
    };

    tokio::spawn(async move {
        match http_client().post(&endpoint).json(&payload).send().await {
            Ok(res) if res.status().is_success() => {
                tracing::debug!(endpoint = %endpoint, status = %res.status(), "Triggered audio-service child pre-warm");
            }
            Ok(res) => {
                tracing::warn!(endpoint = %endpoint, status = %res.status(), "audio-service pre-warm webhook returned non-success status");
            }
            Err(err) => {
                tracing::debug!(endpoint = %endpoint, ?err, "audio-service unreachable for pre-warm webhook (continuing normally)");
            }
        }
    });
}
