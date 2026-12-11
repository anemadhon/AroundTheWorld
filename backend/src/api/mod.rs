pub mod curriculum;
pub mod device_auth;
pub mod health;
pub mod learning;
pub mod tts;

use axum::{
    Router,
    routing::{get, post},
};
use std::sync::Arc;
use tower_http::compression::CompressionLayer;
use tower_http::cors::{Any, CorsLayer};
use tower_http::trace::TraceLayer;

use crate::state::AppState;

pub fn build_router(state: Arc<AppState>) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let api_v1 = Router::new()
        // Curriculum & 195 World Flags
        .route("/curriculum/continents", get(curriculum::list_continents))
        .route(
            "/curriculum/continents/{continent_slug}/levels",
            get(curriculum::list_levels),
        )
        .route("/flags", get(curriculum::list_flags))
        .route("/flags/{iso2}", get(curriculum::get_flag))
        // Neural Teacher TTS with MP3 disk caching
        .route("/tts", get(tts::synthesize_speech))
        // Android TV QR Device Pairing
        .route("/auth/device/code", post(device_auth::request_device_code))
        .route("/auth/device/approve", post(device_auth::approve_device_code))
        .route("/auth/device/token", post(device_auth::poll_device_token))
        // Child Profiles, Learning Sessions, Passport & Parent Report
        .route(
            "/children",
            get(learning::list_children)
                .post(learning::create_child)
                .delete(learning::delete_all_children),
        )
        .route("/children/reset-all", post(learning::reset_all_children))
        .route(
            "/children/{child_id}",
            get(learning::get_child)
                .patch(learning::update_child)
                .delete(learning::delete_child),
        )
        .route("/children/{child_id}/reset", post(learning::reset_child))
        .route("/children/{child_id}/explore/{iso2}", post(learning::explore_flag))
        .route(
            "/children/{child_id}/memory-complete",
            post(learning::complete_memory_match),
        )
        .route("/children/{child_id}/sessions", post(learning::start_session))
        .route(
            "/children/{child_id}/sessions/{session_id}/attempts",
            post(learning::submit_attempt),
        )
        .route(
            "/children/{child_id}/sessions/{session_id}/complete",
            post(learning::complete_session),
        )
        .route("/children/{child_id}/passport", get(learning::get_passport))
        .route(
            "/children/{child_id}/parent-report",
            get(learning::get_parent_report),
        );

    Router::new()
        .route("/health/live", get(health::live))
        .route("/health/ready", get(health::ready))
        .nest("/api/v1", api_v1)
        .layer(CompressionLayer::new())
        .layer(TraceLayer::new_for_http())
        .layer(cors)
        .with_state(state)
}
