use chrono::{DateTime, Utc};
use sqlx::{PgPool, Row, postgres::PgPoolOptions};
use std::collections::{HashMap, HashSet};
use std::path::Path;

use crate::models::{AgeGroup, AudioMode, ChildProfile, FlagProgress, Gender, Locale};
use crate::state::PersistedRuntime;
use crate::storage::state_repo::{RepoFuture, StateRepository};

const SCHEMA_SQL: &str = include_str!("../../migrations/001_aroundtheworld_schema.sql");

/// PostgreSQL implementation of `StateRepository` using the isolated `aroundtheworld` schema:
/// - `aroundtheworld.child_stats`
/// - `aroundtheworld.flag_progress` (with partial indexes for due review, stamps, and explored pool)
/// - `aroundtheworld.explore_milestones`
pub struct PostgresStateRepository {
    pool: PgPool,
    ephemeral: bool,
}

impl PostgresStateRepository {
    pub async fn connect(
        database_url: &str,
        import_json_path: Option<&Path>,
        ephemeral: bool,
    ) -> Result<Self, String> {
        let pool = PgPoolOptions::new()
            .max_connections(10)
            .connect(database_url)
            .await
            .map_err(|e| format!("Failed to connect to PostgreSQL: {e}"))?;

        sqlx::raw_sql(SCHEMA_SQL)
            .execute(&pool)
            .await
            .map_err(|e| format!("Failed to run aroundtheworld schema migrations: {e}"))?;

        let repo = Self { pool, ephemeral };

        let import_enabled = std::env::var("IMPORT_JSON_ON_EMPTY")
            .map(|v| !matches!(v.trim().to_ascii_lowercase().as_str(), "false" | "0" | "no"))
            .unwrap_or(true);
        if import_enabled {
            if let Some(json_path) = import_json_path {
                let _ = repo.import_json_if_empty(json_path).await;
            }
        }

        Ok(repo)
    }

    async fn import_json_if_empty(&self, json_path: &Path) -> Result<(), String> {
        let count: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM aroundtheworld.child_stats WHERE child_id <> 'guest-default'",
        )
            .fetch_one(&self.pool)
            .await
            .map_err(|e| e.to_string())?;
        if count > 0 || !json_path.exists() {
            return Ok(());
        }
        let raw = std::fs::read_to_string(json_path).map_err(|e| e.to_string())?;
        if raw.trim().is_empty() {
            return Ok(());
        }
        let parsed: PersistedRuntime = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
        self.save_internal(&parsed).await?;
        tracing::info!(
            path = %json_path.display(),
            children = parsed.children.len(),
            "Imported legacy AroundTheWorld JSON runtime state into PostgreSQL"
        );
        Ok(())
    }

    async fn load_internal(&self) -> Result<PersistedRuntime, String> {
        let mut rt = PersistedRuntime::default();

        let stat_rows = sqlx::query(
            r#"
            SELECT child_id, total_stars, current_streak_days, profile_fallback_cache, created_at
            FROM aroundtheworld.child_stats
            ORDER BY created_at ASC
            "#,
        )
        .fetch_all(&self.pool)
        .await
        .map_err(|e| format!("Failed to query aroundtheworld.child_stats: {e}"))?;

        for row in stat_rows {
            let child_id: String = row.get("child_id");
            let total_stars: i32 = row.get("total_stars");
            let current_streak_days: i32 = row.get("current_streak_days");
            let fallback_cache: Option<serde_json::Value> = row.get("profile_fallback_cache");
            let created_at: DateTime<Utc> = row.get("created_at");

            let mut profile = fallback_cache
                .and_then(|v| serde_json::from_value::<ChildProfile>(v).ok())
                .unwrap_or_else(|| ChildProfile {
                    id: child_id.clone(),
                    nickname: String::new(),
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
                    created_at,
                    created_by_app: None,
                    linked_apps: None,
                    linked_to_current_app: None,
                });
            profile.id = child_id.clone();
            profile.total_stars = total_stars.max(0) as u32;
            profile.current_streak_days = current_streak_days.max(0) as u32;
            rt.children.insert(child_id, profile);
        }

        let prog_rows = sqlx::query(
            r#"
            SELECT child_id, TRIM(iso2) AS iso2, mastery_level, correct_count, wrong_count,
                   consecutive_correct, stamp_unlocked_at, last_practiced_at, next_review_at
            FROM aroundtheworld.flag_progress
            "#,
        )
        .fetch_all(&self.pool)
        .await
        .map_err(|e| format!("Failed to query aroundtheworld.flag_progress: {e}"))?;

        for row in prog_rows {
            let child_id: String = row.get("child_id");
            let iso2: String = row.get("iso2");
            let fp = FlagProgress {
                iso2: iso2.clone(),
                mastery_level: row.get::<i16, _>("mastery_level").clamp(0, 5) as u8,
                correct_count: row.get::<i32, _>("correct_count").max(0) as u32,
                wrong_count: row.get::<i32, _>("wrong_count").max(0) as u32,
                consecutive_correct: row.get::<i16, _>("consecutive_correct").max(0) as u8,
                stamp_unlocked_at: row.get("stamp_unlocked_at"),
                last_practiced_at: row.get("last_practiced_at"),
                next_review_at: row.get("next_review_at"),
            };
            rt.progress.entry(child_id).or_default().insert(iso2, fp);
        }

        let ms_rows = sqlx::query(
            r#"
            SELECT child_id, continent_slug, last_announced_count
            FROM aroundtheworld.explore_milestones
            "#,
        )
        .fetch_all(&self.pool)
        .await
        .map_err(|e| format!("Failed to query aroundtheworld.explore_milestones: {e}"))?;

        for row in ms_rows {
            let child_id: String = row.get("child_id");
            let slug: String = row.get("continent_slug");
            let count: i16 = row.get("last_announced_count");
            rt.explore_milestones
                .entry(child_id)
                .or_default()
                .insert(slug, count.max(0) as usize);
        }

        Ok(rt)
    }

    async fn save_internal(&self, snapshot: &PersistedRuntime) -> Result<(), String> {
        let mut tx = self
            .pool
            .begin()
            .await
            .map_err(|e| format!("Failed to begin Postgres tx: {e}"))?;

        let mut active_child_ids: HashSet<String> = snapshot.children.keys().cloned().collect();
        for cid in snapshot.progress.keys() {
            active_child_ids.insert(cid.clone());
        }
        for cid in snapshot.explore_milestones.keys() {
            active_child_ids.insert(cid.clone());
        }

        // Deterministic sorted order prevents lock-order inversions across transactions
        let mut keep_ids: Vec<String> = active_child_ids.into_iter().collect();
        keep_ids.sort();
        if keep_ids.is_empty() {
            sqlx::query("DELETE FROM aroundtheworld.child_stats")
                .execute(&mut *tx)
                .await
                .map_err(|e| e.to_string())?;
        } else {
            sqlx::query("DELETE FROM aroundtheworld.child_stats WHERE NOT (child_id = ANY($1))")
                .bind(&keep_ids)
                .execute(&mut *tx)
                .await
                .map_err(|e| e.to_string())?;
        }

        for child_id in &keep_ids {
            let child_opt = snapshot.children.get(child_id);
            let total_stars = child_opt.map(|c| c.total_stars as i32).unwrap_or(0);
            let streak = child_opt
                .map(|c| c.current_streak_days as i32)
                .unwrap_or(1);
            let created_at = child_opt.map(|c| c.created_at).unwrap_or_else(Utc::now);
            let fallback_cache = child_opt.and_then(|c| serde_json::to_value(c).ok());

            sqlx::query(
                r#"
                INSERT INTO aroundtheworld.child_stats (
                    child_id, total_stars, current_streak_days, profile_fallback_cache, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, $5, NOW())
                ON CONFLICT (child_id) DO UPDATE SET
                    total_stars            = EXCLUDED.total_stars,
                    current_streak_days    = EXCLUDED.current_streak_days,
                    profile_fallback_cache = EXCLUDED.profile_fallback_cache,
                    updated_at             = NOW()
                "#,
            )
            .bind(child_id)
            .bind(total_stars)
            .bind(streak)
            .bind(fallback_cache)
            .bind(created_at)
            .execute(&mut *tx)
            .await
            .map_err(|e| format!("Failed to upsert child_stats {child_id}: {e}"))?;

            // Sync flag_progress for this child
            let child_flags: HashMap<String, FlagProgress> = snapshot
                .progress
                .get(child_id)
                .cloned()
                .unwrap_or_default();
            if child_flags.is_empty() {
                sqlx::query("DELETE FROM aroundtheworld.flag_progress WHERE child_id = $1")
                    .bind(child_id)
                    .execute(&mut *tx)
                    .await
                    .map_err(|e| e.to_string())?;
            } else {
                let keep_isos: Vec<String> = child_flags.keys().cloned().collect();
                sqlx::query(
                    "DELETE FROM aroundtheworld.flag_progress WHERE child_id = $1 AND NOT (TRIM(iso2) = ANY($2))",
                )
                .bind(child_id)
                .bind(&keep_isos)
                .execute(&mut *tx)
                .await
                .map_err(|e| e.to_string())?;

                let mut sorted_flags: Vec<(String, FlagProgress)> = child_flags.into_iter().collect();
                sorted_flags.sort_by(|a, b| a.0.cmp(&b.0));

                for (iso2, fp) in sorted_flags {
                    let iso_upper = iso2.trim().to_uppercase();
                    if iso_upper.len() != 2 {
                        continue;
                    }
                    sqlx::query(
                        r#"
                        INSERT INTO aroundtheworld.flag_progress (
                            child_id, iso2, mastery_level, correct_count, wrong_count,
                            consecutive_correct, stamp_unlocked_at, last_practiced_at, next_review_at, updated_at
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
                        ON CONFLICT (child_id, iso2) DO UPDATE SET
                            mastery_level       = EXCLUDED.mastery_level,
                            correct_count       = EXCLUDED.correct_count,
                            wrong_count         = EXCLUDED.wrong_count,
                            consecutive_correct = EXCLUDED.consecutive_correct,
                            stamp_unlocked_at   = EXCLUDED.stamp_unlocked_at,
                            last_practiced_at   = EXCLUDED.last_practiced_at,
                            next_review_at      = EXCLUDED.next_review_at,
                            updated_at          = NOW()
                        "#,
                    )
                    .bind(child_id)
                    .bind(&iso_upper)
                    .bind(fp.mastery_level as i16)
                    .bind(fp.correct_count as i32)
                    .bind(fp.wrong_count as i32)
                    .bind(fp.consecutive_correct as i16)
                    .bind(fp.stamp_unlocked_at)
                    .bind(fp.last_practiced_at)
                    .bind(fp.next_review_at)
                    .execute(&mut *tx)
                    .await
                    .map_err(|e| format!("Failed to upsert flag_progress {child_id}/{iso_upper}: {e}"))?;
                }
            }

            // Sync explore_milestones for this child
            let milestones = snapshot
                .explore_milestones
                .get(child_id)
                .cloned()
                .unwrap_or_default();
            if milestones.is_empty() {
                sqlx::query("DELETE FROM aroundtheworld.explore_milestones WHERE child_id = $1")
                    .bind(child_id)
                    .execute(&mut *tx)
                    .await
                    .map_err(|e| e.to_string())?;
            } else {
                let keep_slugs: Vec<String> = milestones.keys().cloned().collect();
                sqlx::query(
                    "DELETE FROM aroundtheworld.explore_milestones WHERE child_id = $1 AND NOT (continent_slug = ANY($2))",
                )
                .bind(child_id)
                .bind(&keep_slugs)
                .execute(&mut *tx)
                .await
                .map_err(|e| e.to_string())?;

                for (slug, count) in milestones {
                    sqlx::query(
                        r#"
                        INSERT INTO aroundtheworld.explore_milestones (
                            child_id, continent_slug, last_announced_count, updated_at
                        ) VALUES ($1, $2, $3, NOW())
                        ON CONFLICT (child_id, continent_slug) DO UPDATE SET
                            last_announced_count = EXCLUDED.last_announced_count,
                            updated_at           = NOW()
                        "#,
                    )
                    .bind(child_id)
                    .bind(&slug)
                    .bind(count as i16)
                    .execute(&mut *tx)
                    .await
                    .map_err(|e| format!("Failed to upsert explore_milestones {child_id}/{slug}: {e}"))?;
                }
            }
        }

        tx.commit()
            .await
            .map_err(|e| format!("Failed to commit Postgres tx: {e}"))?;
        Ok(())
    }
}

impl StateRepository for PostgresStateRepository {
    fn backend_name(&self) -> &'static str {
        "postgres"
    }

    fn is_ephemeral(&self) -> bool {
        self.ephemeral
    }

    fn load(&self) -> Result<PersistedRuntime, String> {
        Err("PostgresStateRepository requires async load_async()".to_string())
    }

    fn load_async(&self) -> RepoFuture<'_, Result<PersistedRuntime, String>> {
        Box::pin(async move { self.load_internal().await })
    }

    fn ping(&self) -> RepoFuture<'_, Result<(), String>> {
        Box::pin(async move {
            sqlx::query_scalar::<_, i32>("SELECT 1")
                .fetch_one(&self.pool)
                .await
                .map(|_| ())
                .map_err(|e| format!("PostgreSQL ping failed: {e}"))
        })
    }

    fn save<'a>(&'a self, snapshot: &'a PersistedRuntime) -> RepoFuture<'a, Result<(), String>> {
        Box::pin(async move { self.save_internal(snapshot).await })
    }
}
