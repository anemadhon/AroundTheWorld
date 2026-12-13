use around_the_world_backend::{api::build_router, state::AppState};
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::Arc;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

#[tokio::main]
async fn main() {
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,around_the_world_backend=debug".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(8080);

    let pair_base_url = std::env::var("PAIR_BASE_URL")
        .unwrap_or_else(|_| "http://localhost:3000/pair".to_string());

    let state_path = std::env::var("STATE_FILE_PATH")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("data/runtime_state.json"));

    let state = Arc::new(AppState::load(pair_base_url, state_path));
    tracing::info!(
        continents = state.catalog.continents.len(),
        levels = state.catalog.levels.len(),
        flags = state.catalog.flags.len(),
        "Loaded AroundTheWorld 195-country bilingual catalog into memory"
    );

    let app = build_router(state);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("AroundTheWorld Rust backend listening on http://{addr}");

    // Non-blocking background pre-warm for any missing TTS audio clips on fresh installs
    around_the_world_backend::api::tts::spawn_background_prewarm();

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind TCP listener");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("server error");
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
    tracing::info!("Received shutdown signal, shutting down cleanly...");
}
