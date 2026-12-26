use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::{Mutex, RwLock};

use crate::models::{
    AgeGroup, AudioMode, ChildProfile, DeviceCodeRecord, FlagProgress, Gender, LearningSession,
    Locale, SeedDataset,
};
use crate::storage::{
    CatalogRepository, JsonFileStateRepository, SeedCatalogRepository, StateRepository,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PersistedRuntime {
    pub children: HashMap<String, ChildProfile>,
    /// child_id -> (iso2 -> FlagProgress)
    pub progress: HashMap<String, HashMap<String, FlagProgress>>,
    pub device_codes: HashMap<String, DeviceCodeRecord>,
    /// child_id -> (continent_slug -> last explored count when achievement popup triggered)
    #[serde(default)]
    pub explore_milestones: HashMap<String, HashMap<String, usize>>,
}

impl Default for PersistedRuntime {
    fn default() -> Self {
        let mut children = HashMap::new();
        let default_child = ChildProfile {
            id: "guest-default".to_string(),
            nickname: "".to_string(),
            avatar_id: "explorer_cat".to_string(),
            age_years: 4,
            age_group: AgeGroup::Age3To4,
            gender: Gender::Unspecified,
            profile_completed: false,
            ui_locale: Locale::Id,
            audio_mode: AudioMode::Bilingual,
            show_coplay_numbers: true,
            daily_limit_minutes: 15,
            total_stars: 0,
            current_streak_days: 1,
            created_at: Utc::now(),
            created_by_app: Some("system".to_string()),
            linked_apps: None,
            linked_to_current_app: None,
        };
        children.insert(default_child.id.clone(), default_child);
        Self {
            children,
            progress: HashMap::new(),
            device_codes: HashMap::new(),
            explore_milestones: HashMap::new(),
        }
    }
}

pub struct AppState {
    pub catalog_repo: Arc<dyn CatalogRepository>,
    pub state_repo: Arc<dyn StateRepository>,
    pub catalog: Arc<SeedDataset>,
    pub catalog_etag: String,
    pub pair_base_url: String,
    pub runtime: RwLock<PersistedRuntime>,
    pub sessions: RwLock<HashMap<String, LearningSession>>,
    persist_lock: Mutex<()>,
}

impl AppState {
    /// Dependency-injected async constructor supporting PostgreSQL and async repositories.
    pub async fn with_repositories_async(
        pair_base_url: String,
        catalog_repo: Arc<dyn CatalogRepository>,
        state_repo: Arc<dyn StateRepository>,
    ) -> Self {
        let catalog = catalog_repo.dataset();
        let catalog_etag = catalog_repo.etag().to_string();
        let runtime = match state_repo.load_async().await {
            Ok(rt) => rt,
            Err(err) => {
                tracing::warn!(%err, backend = state_repo.backend_name(), "Failed to load runtime state; falling back to default");
                PersistedRuntime::default()
            }
        };

        Self {
            catalog_repo,
            state_repo,
            catalog,
            catalog_etag,
            pair_base_url,
            runtime: RwLock::new(runtime),
            sessions: RwLock::new(HashMap::new()),
            persist_lock: Mutex::new(()),
        }
    }

    /// Dependency-injected constructor accepting pluggable `CatalogRepository` and `StateRepository`.
    pub fn with_repositories(
        pair_base_url: String,
        catalog_repo: Arc<dyn CatalogRepository>,
        state_repo: Arc<dyn StateRepository>,
    ) -> Self {
        let catalog = catalog_repo.dataset();
        let catalog_etag = catalog_repo.etag().to_string();
        let runtime = match state_repo.load() {
            Ok(rt) => rt,
            Err(err) => {
                tracing::warn!(%err, backend = state_repo.backend_name(), "Failed to load runtime state; falling back to default");
                PersistedRuntime::default()
            }
        };

        Self {
            catalog_repo,
            state_repo,
            catalog,
            catalog_etag,
            pair_base_url,
            runtime: RwLock::new(runtime),
            sessions: RwLock::new(HashMap::new()),
            persist_lock: Mutex::new(()),
        }
    }

    /// Convenience loader using embedded catalog + local JSON file repository.
    pub fn load(pair_base_url: String, state_path: PathBuf) -> Self {
        Self::with_repositories(
            pair_base_url,
            Arc::new(SeedCatalogRepository::load_embedded()),
            Arc::new(JsonFileStateRepository::new(state_path)),
        )
    }

    pub async fn persist(&self) {
        // Serialize persistence writes to eliminate PostgreSQL row-lock deadlocks on rapid clicks
        let _guard = self.persist_lock.lock().await;
        let snapshot = self.runtime.read().await.clone();
        if let Err(err) = self.state_repo.save(&snapshot).await {
            tracing::warn!(%err, backend = self.state_repo.backend_name(), "Failed to persist runtime state");
        }
    }
}
