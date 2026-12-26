use axum::{Json, extract::State, http::StatusCode, response::IntoResponse};
use serde_json::{Value, json};
use std::sync::Arc;

use crate::state::AppState;

pub async fn live() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

pub async fn ready(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let identity_source =
        crate::api::identity_client::resolve_identity_service_url(state.state_repo.is_ephemeral())
            .unwrap_or_else(|| "local-fallback".to_string());

    if let Err(err) = state.state_repo.ping().await {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(json!({
                "status": "not_ready",
                "catalog_backend": state.catalog_repo.backend_name(),
                "storage_backend": state.state_repo.backend_name(),
                "identity_source": identity_source,
                "error": err,
            })),
        )
            .into_response();
    }

    (
        StatusCode::OK,
        Json(json!({
            "status": "ready",
            "catalog_backend": state.catalog_repo.backend_name(),
            "storage_backend": state.state_repo.backend_name(),
            "identity_source": identity_source,
            "continents_loaded": state.catalog.continents.len(),
            "levels_loaded": state.catalog.levels.len(),
            "flags_loaded": state.catalog.flags.len(),
        })),
    )
        .into_response()
}
