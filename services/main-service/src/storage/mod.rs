pub mod catalog;
pub mod json_state_repo;
pub mod memory_state_repo;
pub mod postgres_state_repo;
pub mod state_repo;

use std::path::PathBuf;
use std::sync::Arc;

pub use catalog::{CatalogRepository, SeedCatalogRepository};
pub use json_state_repo::JsonFileStateRepository;
pub use memory_state_repo::InMemoryStateRepository;
pub use postgres_state_repo::PostgresStateRepository;
pub use state_repo::StateRepository;

/// Builds the configured `StateRepository` implementation from `STORAGE_BACKEND`.
/// Defaults to `"json"` (`JsonFileStateRepository`), supports `"memory"` and `"postgres"`.
pub async fn build_state_repository_from_env(default_json_path: PathBuf) -> Arc<dyn StateRepository> {
    let backend = std::env::var("STORAGE_BACKEND")
        .unwrap_or_else(|_| "json".to_string())
        .trim()
        .to_lowercase();

    match backend.as_str() {
        "" | "json" | "json-file" => Arc::new(JsonFileStateRepository::new(default_json_path)),
        "memory" | "in-memory" => Arc::new(InMemoryStateRepository::new()),
        "postgres" | "postgresql" => {
            let db_url = std::env::var("AROUNDTHEWORLD_DATABASE_URL")
                .or_else(|_| std::env::var("DATABASE_URL"))
                .expect("DATABASE_URL (or AROUNDTHEWORLD_DATABASE_URL) is required when STORAGE_BACKEND=postgres");
            let repo = PostgresStateRepository::connect(
                &db_url,
                Some(default_json_path.as_path()),
                false,
            )
            .await
            .expect("failed to initialize PostgresStateRepository");
            Arc::new(repo)
        }
        other => {
            panic!(
                "Unsupported STORAGE_BACKEND '{other}'. Supported values: json, memory, postgres"
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{AgeGroup, AudioMode, ChildProfile, Gender, Locale};
    use chrono::Utc;
    use uuid::Uuid;

    #[test]
    fn seed_catalog_repository_loads_195_flags_and_etag() {
        let repo = SeedCatalogRepository::load_embedded();
        assert_eq!(repo.backend_name(), "embedded-seed");
        assert_eq!(repo.continents().len(), 6);
        assert_eq!(repo.levels().len(), 22);
        assert_eq!(repo.flags().len(), 195);
        assert!(repo.find_flag("ID").is_some());
        assert!(repo.find_flag("my").is_some());
        assert!(repo.etag().starts_with('"') && repo.etag().ends_with('"'));
    }

    #[tokio::test]
    async fn json_file_repository_saves_atomically_and_reloads() {
        let path = std::env::temp_dir().join(format!(
            "around_the_world_repo_test_{}.json",
            Uuid::now_v7().simple()
        ));
        let repo = JsonFileStateRepository::new(path.clone());
        assert_eq!(repo.backend_name(), "json-file");
        assert!(repo.is_ephemeral());

        let mut rt = repo.load().expect("default load should succeed");
        rt.children.insert(
            "child_1".to_string(),
            ChildProfile {
                id: "child_1".to_string(),
                nickname: "Bima".to_string(),
                avatar_id: "explorer_lion".to_string(),
                age_years: 5,
                age_group: AgeGroup::Age5To7,
                gender: Gender::Boy,
                profile_completed: true,
                ui_locale: Locale::Id,
                audio_mode: AudioMode::Bilingual,
                show_coplay_numbers: true,
                daily_limit_minutes: 15,
                total_stars: 7,
                current_streak_days: 2,
                created_at: Utc::now(),
                created_by_app: None,
                linked_apps: None,
                linked_to_current_app: None,
            },
        );

        repo.save(&rt).await.expect("atomic save should succeed");
        let reloaded = repo.load().expect("reload should succeed");
        let child = reloaded.children.get("child_1").expect("child must exist");
        assert_eq!(child.nickname, "Bima");
        assert_eq!(child.total_stars, 7);

        let _ = std::fs::remove_file(&path);
    }

    #[tokio::test]
    async fn in_memory_repository_roundtrips_state() {
        let repo = InMemoryStateRepository::new();
        assert_eq!(repo.backend_name(), "memory");
        assert!(repo.is_ephemeral());

        let mut rt = repo.load().expect("load ok");
        rt.explore_milestones
            .entry("guest-default".into())
            .or_default()
            .insert("asia".into(), 4);
        repo.save(&rt).await.expect("save ok");

        let reloaded = repo.load().expect("reload ok");
        assert_eq!(
            reloaded
                .explore_milestones
                .get("guest-default")
                .and_then(|m| m.get("asia")),
            Some(&4)
        );
    }
}
