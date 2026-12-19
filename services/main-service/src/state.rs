use chrono::Utc;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::RwLock;

use crate::models::{
    AgeGroup, AudioMode, ChildProfile, DeviceCodeRecord, FlagProgress, Gender, LearningSession,
    Locale, SeedDataset,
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
    pub catalog: Arc<SeedDataset>,
    pub catalog_etag: String,
    pub pair_base_url: String,
    pub state_path: PathBuf,
    pub runtime: RwLock<PersistedRuntime>,
    pub sessions: RwLock<HashMap<String, LearningSession>>,
}

impl AppState {
    pub fn load(pair_base_url: String, state_path: PathBuf) -> Self {
        let raw_seed = include_str!("../seed/world_flags_195.json");
        let dataset: SeedDataset =
            serde_json::from_str(raw_seed).expect("embedded world_flags_195.json must be valid");

        let mut hasher = Sha256::new();
        hasher.update(raw_seed.as_bytes());
        let catalog_etag = format!("\"{:x}\"", hasher.finalize())[..18].to_string() + "\"";

        let runtime = if let Ok(content) = fs::read_to_string(&state_path) {
            serde_json::from_str::<PersistedRuntime>(&content).unwrap_or_default()
        } else {
            PersistedRuntime::default()
        };

        Self {
            catalog: Arc::new(dataset),
            catalog_etag,
            pair_base_url,
            state_path,
            runtime: RwLock::new(runtime),
            sessions: RwLock::new(HashMap::new()),
        }
    }

    pub async fn persist(&self) {
        let snapshot = self.runtime.read().await.clone();
        if let Some(parent) = self.state_path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(json) = serde_json::to_string_pretty(&snapshot) {
            let _ = fs::write(&self.state_path, json);
        }
    }
}
