use axum::{Json, extract::State};
use serde_json::{Value, json};
use std::sync::Arc;

use crate::state::AppState;

pub async fn live() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

pub async fn ready(State(state): State<Arc<AppState>>) -> Json<Value> {
    Json(json!({
        "status": "ready",
        "continents_loaded": state.catalog.continents.len(),
        "levels_loaded": state.catalog.levels.len(),
        "flags_loaded": state.catalog.flags.len(),
    }))
}
