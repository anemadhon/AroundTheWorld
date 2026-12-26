use around_the_world_backend::{
    api::build_router,
    state::AppState,
    storage::{SeedCatalogRepository, build_state_repository_from_env},
};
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

    let catalog_repo = Arc::new(SeedCatalogRepository::load_embedded());
    let state_repo = build_state_repository_from_env(state_path).await;
    let state = Arc::new(
        AppState::with_repositories_async(pair_base_url, catalog_repo, state_repo).await,
    );
    tracing::info!(
        continents = state.catalog.continents.len(),
        levels = state.catalog.levels.len(),
        flags = state.catalog.flags.len(),
        catalog_backend = state.catalog_repo.backend_name(),
        storage_backend = state.state_repo.backend_name(),
        "Loaded AroundTheWorld 195-country bilingual catalog into memory"
    );

    let app = build_router(state);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("AroundTheWorld Rust backend listening on http://{addr}");

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind TCP listener");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("server error");
}

async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install SIGTERM handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }

    tracing::info!("Received shutdown signal, shutting down cleanly...");
}
