use crate::models::ChildProfile;
use serde::Deserialize;
use serde_json::Value;
use std::sync::OnceLock;
use std::time::Duration;

#[derive(Debug, Deserialize)]
struct Envelope<T> {
    data: T,
}

fn http_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .timeout(Duration::from_secs(3))
            .build()
            .expect("failed to build identity reqwest client")
    })
}

pub fn resolve_identity_service_url(is_ephemeral: bool) -> Option<String> {
    if is_ephemeral {
        return None;
    }
    let raw = std::env::var("IDENTITY_SERVICE_URL")
        .unwrap_or_else(|_| "http://127.0.0.1:8786".to_string());
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty()
        || trimmed.eq_ignore_ascii_case("disabled")
        || trimmed.eq_ignore_ascii_case("off")
        || trimmed.eq_ignore_ascii_case("none")
    {
        return None;
    }
    Some(trimmed.to_string())
}

const APP_ID: &str = "aroundtheworld";
const APP_DISPLAY_NAME: &str = "AroundTheWorld";

pub async fn list_children(base_url: &str) -> Result<Vec<ChildProfile>, String> {
    let url = format!("{base_url}/api/v1/children?app={APP_ID}");
    let res = http_client()
        .get(&url)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("identity list_children HTTP {}", res.status()));
    }
    let env: Envelope<Vec<ChildProfile>> = res.json().await.map_err(|e| e.to_string())?;
    Ok(env.data)
}

pub async fn get_child(base_url: &str, child_id: &str) -> Result<Option<ChildProfile>, String> {
    let url = format!("{base_url}/api/v1/children/{child_id}?app={APP_ID}");
    let res = http_client()
        .get(&url)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    if !res.status().is_success() {
        return Err(format!("identity get_child HTTP {}", res.status()));
    }
    let env: Envelope<ChildProfile> = res.json().await.map_err(|e| e.to_string())?;
    Ok(Some(env.data))
}

pub async fn create_child(base_url: &str, payload: &Value) -> Result<ChildProfile, String> {
    let url = format!("{base_url}/api/v1/children");
    let mut enriched = payload.clone();
    if let Some(obj) = enriched.as_object_mut() {
        obj.entry("app_id")
            .or_insert_with(|| Value::String(APP_ID.to_string()));
        obj.entry("app_display_name")
            .or_insert_with(|| Value::String(APP_DISPLAY_NAME.to_string()));
    }
    let res = http_client()
        .post(&url)
        .json(&enriched)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("identity create_child HTTP {}", res.status()));
    }
    let env: Envelope<ChildProfile> = res.json().await.map_err(|e| e.to_string())?;
    Ok(env.data)
}

pub async fn link_child_app(base_url: &str, child_id: &str) -> Result<Option<ChildProfile>, String> {
    let url = format!("{base_url}/api/v1/children/{child_id}/link-app");
    let payload = serde_json::json!({
        "app_id": APP_ID,
        "app_display_name": APP_DISPLAY_NAME,
    });
    let res = http_client()
        .post(&url)
        .json(&payload)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    if !res.status().is_success() {
        return Err(format!("identity link_child_app HTTP {}", res.status()));
    }
    let env: Envelope<ChildProfile> = res.json().await.map_err(|e| e.to_string())?;
    Ok(Some(env.data))
}

pub async fn update_child(
    base_url: &str,
    child_id: &str,
    payload: &Value,
) -> Result<Option<ChildProfile>, String> {
    let url = format!("{base_url}/api/v1/children/{child_id}");
    let res = http_client()
        .patch(&url)
        .json(payload)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    if !res.status().is_success() {
        return Err(format!("identity update_child HTTP {}", res.status()));
    }
    let env: Envelope<ChildProfile> = res.json().await.map_err(|e| e.to_string())?;
    Ok(Some(env.data))
}

pub async fn delete_child(base_url: &str, child_id: &str) -> Result<bool, String> {
    let url = format!("{base_url}/api/v1/children/{child_id}");
    let res = http_client()
        .delete(&url)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(false);
    }
    if !res.status().is_success() {
        return Err(format!("identity delete_child HTTP {}", res.status()));
    }
    Ok(true)
}

pub async fn delete_all_children(base_url: &str) -> Result<(), String> {
    let url = format!("{base_url}/api/v1/children");
    let res = http_client()
        .delete(&url)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("identity delete_all_children HTTP {}", res.status()));
    }
    Ok(())
}
