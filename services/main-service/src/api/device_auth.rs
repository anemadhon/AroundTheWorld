use axum::{Json, extract::State, http::StatusCode, response::IntoResponse};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use uuid::Uuid;

use crate::domain::device_code::{create_device_code, normalize_user_code};
use crate::models::{DeviceCodeStatus, err_response, ok_response};
use crate::state::AppState;

#[derive(Debug, Deserialize)]
pub struct DeviceCodeRequest {
    pub device_name: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct DeviceCodeResponse {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    pub verification_uri_complete: String,
    pub expires_in: i64,
    pub interval_seconds: u64,
}

#[derive(Debug, Deserialize)]
pub struct DeviceApproveRequest {
    pub user_code: String,
    pub email: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct DeviceTokenPollRequest {
    pub device_code: String,
}

pub async fn request_device_code(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<DeviceCodeRequest>,
) -> impl IntoResponse {
    let device_name = payload
        .device_name
        .unwrap_or_else(|| "Living Room Android TV".to_string());
    let now = Utc::now();
    let rec = create_device_code(device_name, now);

    let resp = DeviceCodeResponse {
        device_code: rec.device_code.clone(),
        user_code: rec.user_code.clone(),
        verification_uri: state.pair_base_url.clone(),
        verification_uri_complete: format!("{}?code={}", state.pair_base_url, rec.user_code),
        expires_in: 600,
        interval_seconds: 5,
    };

    {
        let mut rt = state.runtime.write().await;
        rt.device_codes.insert(rec.device_code.clone(), rec);
    }
    state.persist().await;

    (StatusCode::CREATED, Json(ok_response(resp)))
}

pub async fn approve_device_code(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<DeviceApproveRequest>,
) -> impl IntoResponse {
    let normalized = normalize_user_code(&payload.user_code);
    let now = Utc::now();

    let mut rt = state.runtime.write().await;
    let found = rt
        .device_codes
        .values_mut()
        .find(|d| d.user_code == normalized);

    let Some(rec) = found else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Kode pairing TV tidak ditemukan")),
        )
            .into_response();
    };

    if rec.expires_at < now {
        rec.status = DeviceCodeStatus::Expired;
        return (
            StatusCode::BAD_REQUEST,
            Json(err_response("DEVICE_CODE_EXPIRED", "Kode pairing sudah kedaluwarsa")),
        )
            .into_response();
    }

    if rec.status != DeviceCodeStatus::Pending {
        return (
            StatusCode::CONFLICT,
            Json(err_response("CONFLICT", "Kode pairing sudah digunakan")),
        )
            .into_response();
    }

    rec.status = DeviceCodeStatus::Approved;
    rec.approved_email = Some(
        payload
            .email
            .unwrap_or_else(|| "orangtua@aroundtheworld.app".to_string()),
    );
    let dev_name = rec.device_name.clone();
    drop(rt);
    state.persist().await;

    Json(ok_response(serde_json::json!({
        "approved": true,
        "device_name": dev_name
    })))
    .into_response()
}

pub async fn poll_device_token(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<DeviceTokenPollRequest>,
) -> impl IntoResponse {
    let now = Utc::now();
    let mut rt = state.runtime.write().await;

    let Some(rec) = rt.device_codes.get_mut(&payload.device_code) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Device code tidak ditemukan")),
        )
            .into_response();
    };

    if rec.expires_at < now {
        rec.status = DeviceCodeStatus::Expired;
        return (
            StatusCode::BAD_REQUEST,
            Json(err_response("DEVICE_CODE_EXPIRED", "Kode QR TV sudah kedaluwarsa")),
        )
            .into_response();
    }

    match rec.status {
        DeviceCodeStatus::Pending => (
            StatusCode::BAD_REQUEST,
            Json(err_response("AUTHORIZATION_PENDING", "Menunggu persetujuan dari HP orang tua")),
        )
            .into_response(),
        DeviceCodeStatus::Approved => {
            rec.status = DeviceCodeStatus::Consumed;
            let email = rec
                .approved_email
                .clone()
                .unwrap_or_else(|| "orangtua@aroundtheworld.app".to_string());
            drop(rt);
            state.persist().await;

            Json(ok_response(serde_json::json!({
                "access_token": format!("atw_tv_{}", Uuid::now_v7().simple()),
                "refresh_token": format!("rt_tv_{}", Uuid::now_v7().simple()),
                "expires_in": 900,
                "parent": {
                    "id": "parent-01",
                    "email": email,
                    "preferred_locale": "id"
                }
            })))
            .into_response()
        }
        DeviceCodeStatus::Consumed => (
            StatusCode::CONFLICT,
            Json(err_response("CONFLICT", "Kode pairing sudah ditukar")),
        )
            .into_response(),
        DeviceCodeStatus::Expired => (
            StatusCode::BAD_REQUEST,
            Json(err_response("DEVICE_CODE_EXPIRED", "Kode QR TV sudah kedaluwarsa")),
        )
            .into_response(),
    }
}
