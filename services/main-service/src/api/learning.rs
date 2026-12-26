use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
    response::IntoResponse,
};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use uuid::Uuid;

use crate::domain::mastery::{apply_attempt, mark_explored};
use crate::domain::quiz_generator::{
    build_questions, select_daily_review_targets, select_smart_pool_targets,
};
use crate::models::{
    AgeGroup, AudioMode, BilingualText, ChildProfile, FlagProgress, GameMode, Gender,
    LearningSession, Locale, err_response, ok_response,
};
use crate::state::AppState;

#[derive(Debug, Deserialize, Serialize)]
pub struct CreateChildRequest {
    pub nickname: String,
    pub age_years: u8,
    pub gender: Gender,
    pub ui_locale: Option<Locale>,
    pub audio_mode: Option<AudioMode>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct UpdateChildRequest {
    pub nickname: Option<String>,
    pub avatar_id: Option<String>,
    pub age_years: Option<u8>,
    pub age_group: Option<AgeGroup>,
    pub gender: Option<Gender>,
    pub profile_completed: Option<bool>,
    pub ui_locale: Option<Locale>,
    pub audio_mode: Option<AudioMode>,
    pub show_coplay_numbers: Option<bool>,
    pub daily_limit_minutes: Option<u16>,
}

#[derive(Debug, Deserialize)]
pub struct SessionScopeDto {
    #[serde(rename = "type")]
    pub scope_type: String,
    pub level_id: Option<String>,
    pub continent_slug: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct StartSessionRequest {
    pub mode: GameMode,
    pub scope: SessionScopeDto,
}

#[derive(Debug, Deserialize)]
pub struct SubmitAttemptRequest {
    pub question_index: usize,
    pub target_iso2: String,
    pub selected_iso2: String,
    pub wrong_attempts_before_correct: u8,
    pub hint_used: bool,
    pub response_time_ms: u32,
}

#[derive(Debug, Serialize)]
pub struct PassportStampDto {
    pub iso2: String,
    pub continent_slug: String,
    pub name: BilingualText,
    pub flag_svg_url: String,
    pub mastery_level: u8,
    pub stamp_unlocked: bool,
    pub stars: u8,
}

#[derive(Debug, Serialize)]
pub struct ExploreFlagResponseDto {
    #[serde(flatten)]
    pub progress: FlagProgress,
    pub continent_slug: String,
    pub newly_explored: bool,
    pub continent_explored_count: usize,
    pub continent_total_flags: usize,
    pub min_required: usize,
    pub achievement_unlocked: bool,
    pub is_first_unlock: bool,
}

/// Minimum explored countries per continent to unlock Quiz & Memory Match
/// (and recurring milestone interval for the Explorer Achievement popup):
/// - Age 3–4: 2 countries
/// - Age 5:   4 countries
/// - Age 6–7: 6 countries
pub fn min_explore_for_child(child: &ChildProfile) -> usize {
    if child.age_group == AgeGroup::Age3To4 || child.age_years <= 4 {
        2
    } else if child.age_years <= 5 {
        4
    } else {
        6
    }
}

fn merge_app_stats(mut remote: ChildProfile, local: Option<&ChildProfile>) -> ChildProfile {
    if let Some(loc) = local {
        remote.total_stars = loc.total_stars;
        remote.current_streak_days = loc.current_streak_days;
    }
    remote
}

pub async fn list_children(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    if let Some(identity_url) =
        crate::api::identity_client::resolve_identity_service_url(state.state_repo.is_ephemeral())
    {
        if let Ok(remote_children) = crate::api::identity_client::list_children(&identity_url).await
        {
            let mut rt = state.runtime.write().await;
            let mut merged: Vec<ChildProfile> = Vec::with_capacity(remote_children.len());
            for rc in remote_children {
                let local = rt.children.get(&rc.id).cloned();
                let enriched = merge_app_stats(rc, local.as_ref());
                rt.children.insert(enriched.id.clone(), enriched.clone());
                merged.push(enriched);
            }
            drop(rt);
            merged.sort_by_key(|c| c.created_at);
            return Json(ok_response(merged));
        }
    }

    let rt = state.runtime.read().await;
    let mut items: Vec<_> = rt.children.values().cloned().collect();
    items.sort_by_key(|c| c.created_at);
    Json(ok_response(items))
}

pub async fn create_child(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<CreateChildRequest>,
) -> impl IntoResponse {
    let nick = payload.nickname.trim().to_string();
    if nick.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(err_response("VALIDATION_ERROR", "Nama anak wajib diisi")),
        )
            .into_response();
    }

    if let Some(identity_url) =
        crate::api::identity_client::resolve_identity_service_url(state.state_repo.is_ephemeral())
    {
        if let Ok(req_json) = serde_json::to_value(&payload) {
            if let Ok(remote_child) =
                crate::api::identity_client::create_child(&identity_url, &req_json).await
            {
                {
                    let mut rt = state.runtime.write().await;
                    rt.children
                        .insert(remote_child.id.clone(), remote_child.clone());
                }
                state.persist().await;
                return (StatusCode::CREATED, Json(ok_response(remote_child))).into_response();
            }
        }
    }

    let age_years = payload.age_years.clamp(3, 7);
    let age_group = if age_years <= 4 {
        AgeGroup::Age3To4
    } else {
        AgeGroup::Age5To7
    };
    let avatar_id = match payload.gender {
        Gender::Boy => "explorer_boy",
        Gender::Girl => "explorer_girl",
        Gender::Unspecified => "explorer_cat",
    }
    .to_string();

    let child = ChildProfile {
        id: format!("child_{}", Uuid::now_v7().simple()),
        nickname: nick,
        avatar_id,
        age_years,
        age_group,
        gender: payload.gender,
        profile_completed: true,
        ui_locale: payload.ui_locale.unwrap_or(Locale::Id),
        audio_mode: payload.audio_mode.unwrap_or(AudioMode::Bilingual),
        show_coplay_numbers: true,
        daily_limit_minutes: 15,
        total_stars: 0,
        current_streak_days: 1,
        created_at: Utc::now(),
        created_by_app: Some("aroundtheworld".to_string()),
        linked_apps: None,
        linked_to_current_app: Some(true),
    };

    {
        let mut rt = state.runtime.write().await;
        rt.children.insert(child.id.clone(), child.clone());
    }
    state.persist().await;
    // Notify shared edtech-audio-service when running without edtech-identity-service
    if !state.state_repo.is_ephemeral() {
        crate::api::audio_webhook::trigger_child_prewarm(
            child.nickname.clone(),
            &child.gender,
            child.age_years,
        );
    }

    (StatusCode::CREATED, Json(ok_response(child))).into_response()
}

pub async fn get_child(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
) -> impl IntoResponse {
    if let Some(identity_url) =
        crate::api::identity_client::resolve_identity_service_url(state.state_repo.is_ephemeral())
    {
        if let Ok(remote_opt) =
            crate::api::identity_client::get_child(&identity_url, &child_id).await
        {
            if let Some(rc) = remote_opt {
                let mut rt = state.runtime.write().await;
                let enriched = merge_app_stats(rc, rt.children.get(&child_id));
                rt.children.insert(enriched.id.clone(), enriched.clone());
                return Json(ok_response(enriched)).into_response();
            }
            return (
                StatusCode::NOT_FOUND,
                Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
            )
                .into_response();
        }
    }

    let rt = state.runtime.read().await;
    let Some(child) = rt.children.get(&child_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };
    Json(ok_response(child.clone())).into_response()
}

pub async fn update_child(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
    Json(payload): Json<UpdateChildRequest>,
) -> impl IntoResponse {
    if let Some(identity_url) =
        crate::api::identity_client::resolve_identity_service_url(state.state_repo.is_ephemeral())
    {
        if let Ok(req_json) = serde_json::to_value(&payload) {
            if let Ok(remote_opt) =
                crate::api::identity_client::update_child(&identity_url, &child_id, &req_json).await
            {
                if let Some(rc) = remote_opt {
                    let mut rt = state.runtime.write().await;
                    let enriched = merge_app_stats(rc, rt.children.get(&child_id));
                    rt.children.insert(enriched.id.clone(), enriched.clone());
                    drop(rt);
                    state.persist().await;
                    return Json(ok_response(enriched)).into_response();
                }
                return (
                    StatusCode::NOT_FOUND,
                    Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
                )
                    .into_response();
            }
        }
    }

    let mut rt = state.runtime.write().await;
    let Some(child) = rt.children.get_mut(&child_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };

    if let Some(nick) = payload.nickname {
        if !nick.trim().is_empty() {
            child.nickname = nick.trim().to_string();
        }
    }
    if let Some(av) = payload.avatar_id {
        child.avatar_id = av;
    }
    if let Some(years) = payload.age_years {
        let clamped = years.clamp(3, 7);
        child.age_years = clamped;
        child.age_group = if clamped <= 4 {
            AgeGroup::Age3To4
        } else {
            AgeGroup::Age5To7
        };
    }
    if let Some(ag) = payload.age_group {
        child.age_group = ag;
    }
    if let Some(g) = payload.gender {
        child.avatar_id = match g {
            Gender::Boy => "explorer_boy".to_string(),
            Gender::Girl => "explorer_girl".to_string(),
            Gender::Unspecified => "explorer_cat".to_string(),
        };
        child.gender = g;
    }
    if let Some(done) = payload.profile_completed {
        child.profile_completed = done;
    }
    if let Some(loc) = payload.ui_locale {
        child.ui_locale = loc;
    }
    if let Some(am) = payload.audio_mode {
        child.audio_mode = am;
    }
    if let Some(coplay) = payload.show_coplay_numbers {
        child.show_coplay_numbers = coplay;
    }
    if let Some(lim) = payload.daily_limit_minutes {
        child.daily_limit_minutes = lim.clamp(5, 120);
    }

    let updated = child.clone();
    drop(rt);
    state.persist().await;

    Json(ok_response(updated)).into_response()
}

pub async fn reset_child(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
) -> impl IntoResponse {
    let mut rt = state.runtime.write().await;
    let Some(child) = rt.children.get_mut(&child_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };

    child.total_stars = 0;
    child.current_streak_days = 1;
    let updated = child.clone();
    rt.progress.remove(&child_id);
    rt.explore_milestones.remove(&child_id);
    drop(rt);
    state.persist().await;

    Json(ok_response(updated)).into_response()
}

pub async fn link_child_app(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
) -> impl IntoResponse {
    if let Some(identity_url) =
        crate::api::identity_client::resolve_identity_service_url(state.state_repo.is_ephemeral())
    {
        if let Ok(remote_opt) =
            crate::api::identity_client::link_child_app(&identity_url, &child_id).await
        {
            if let Some(rc) = remote_opt {
                let mut rt = state.runtime.write().await;
                let enriched = merge_app_stats(rc, rt.children.get(&child_id));
                rt.children.insert(enriched.id.clone(), enriched.clone());
                drop(rt);
                state.persist().await;
                return Json(ok_response(enriched)).into_response();
            }
            return (
                StatusCode::NOT_FOUND,
                Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
            )
                .into_response();
        }
    }

    let mut rt = state.runtime.write().await;
    let Some(child) = rt.children.get_mut(&child_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };
    child.linked_to_current_app = Some(true);
    let updated = child.clone();
    drop(rt);
    state.persist().await;
    Json(ok_response(updated)).into_response()
}

pub async fn reset_all_children(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    let mut rt = state.runtime.write().await;
    let count = rt.children.len();
    for child in rt.children.values_mut() {
        child.total_stars = 0;
        child.current_streak_days = 1;
    }
    rt.progress.clear();
    rt.explore_milestones.clear();
    drop(rt);
    state.persist().await;

    Json(ok_response(serde_json::json!({
        "reset_children_count": count
    })))
    .into_response()
}

pub async fn delete_child(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
) -> impl IntoResponse {
    if child_id == "guest-default" {
        return (
            StatusCode::BAD_REQUEST,
            Json(err_response(
                "CANNOT_DELETE_DEFAULT",
                "Profil bawaan tidak dapat dihapus",
            )),
        )
            .into_response();
    }

    let mut remote_deleted = false;
    if let Some(identity_url) =
        crate::api::identity_client::resolve_identity_service_url(state.state_repo.is_ephemeral())
    {
        if let Ok(deleted) =
            crate::api::identity_client::delete_child(&identity_url, &child_id).await
        {
            if !deleted {
                return (
                    StatusCode::NOT_FOUND,
                    Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
                )
                    .into_response();
            }
            remote_deleted = true;
        }
    }

    let mut rt = state.runtime.write().await;
    let local_removed = rt.children.remove(&child_id).is_some();
    if !remote_deleted && !local_removed {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    }
    rt.progress.remove(&child_id);
    rt.explore_milestones.remove(&child_id);
    drop(rt);

    {
        let mut sessions = state.sessions.write().await;
        sessions.retain(|_, s| s.child_id != child_id);
    }

    state.persist().await;

    Json(ok_response(serde_json::json!({
        "deleted_child_id": child_id
    })))
    .into_response()
}

pub async fn delete_all_children(State(state): State<Arc<AppState>>) -> impl IntoResponse {
    if let Some(identity_url) =
        crate::api::identity_client::resolve_identity_service_url(state.state_repo.is_ephemeral())
    {
        let _ = crate::api::identity_client::delete_all_children(&identity_url).await;
    }

    let mut rt = state.runtime.write().await;
    let before = rt.children.len();
    rt.children.retain(|id, _| id == "guest-default");
    let deleted_count = before.saturating_sub(rt.children.len());

    if let Some(guest) = rt.children.get_mut("guest-default") {
        guest.nickname = String::new();
        guest.avatar_id = "explorer_cat".to_string();
        guest.age_years = 4;
        guest.age_group = AgeGroup::Age3To4;
        guest.gender = Gender::Unspecified;
        guest.profile_completed = false;
        guest.total_stars = 0;
        guest.current_streak_days = 1;
    }
    rt.progress.clear();
    rt.explore_milestones.clear();
    drop(rt);

    {
        let mut sessions = state.sessions.write().await;
        sessions.clear();
    }

    state.persist().await;

    Json(ok_response(serde_json::json!({
        "deleted_children_count": deleted_count
    })))
    .into_response()
}

pub async fn explore_flag(
    State(state): State<Arc<AppState>>,
    Path((child_id, iso2)): Path<(String, String)>,
) -> impl IntoResponse {
    let iso_upper = iso2.to_uppercase();
    let Some(flag_meta) = state.catalog.flags.iter().find(|f| f.iso2 == iso_upper) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Bendera tidak ditemukan")),
        )
            .into_response();
    };
    let continent_slug = flag_meta.continent_slug.clone();
    let continent_flags: Vec<&str> = state
        .catalog
        .flags
        .iter()
        .filter(|f| f.continent_slug == continent_slug)
        .map(|f| f.iso2.as_str())
        .collect();
    let continent_total_flags = continent_flags.len();

    let now = Utc::now();
    let mut rt = state.runtime.write().await;
    let min_required = rt
        .children
        .get(&child_id)
        .map(min_explore_for_child)
        .unwrap_or(2);

    let child_prog = rt.progress.entry(child_id.clone()).or_default();
    let entry = child_prog
        .entry(iso_upper.clone())
        .or_insert_with(|| FlagProgress::new(iso_upper.clone()));
    let newly_explored = entry.mastery_level < 1;
    mark_explored(entry, now);
    let snapshot = entry.clone();

    let continent_explored_count = continent_flags
        .iter()
        .filter(|code| {
            child_prog
                .get(**code)
                .map(|p| p.mastery_level >= 1)
                .unwrap_or(false)
        })
        .count();

    let prev_count = if newly_explored {
        continent_explored_count.saturating_sub(1)
    } else {
        continent_explored_count
    };

    let child_milestones = rt.explore_milestones.entry(child_id).or_default();
    let mut achievement_unlocked = false;
    let mut is_first_unlock = false;

    if newly_explored {
        let crossed_min = prev_count < min_required && continent_explored_count >= min_required;
        match child_milestones.get(&continent_slug).copied() {
            None => {
                if crossed_min {
                    achievement_unlocked = true;
                    is_first_unlock = true;
                    child_milestones.insert(continent_slug.clone(), continent_explored_count);
                } else if prev_count >= min_required {
                    // Existing child who already had flags before milestone tracking:
                    // anchor baseline to prev_count so every +min_required new flags triggers!
                    child_milestones.insert(continent_slug.clone(), prev_count);
                    if continent_explored_count.saturating_sub(prev_count) >= min_required
                        || continent_explored_count == continent_total_flags
                    {
                        achievement_unlocked = true;
                        child_milestones.insert(continent_slug.clone(), continent_explored_count);
                    }
                }
            }
            Some(last_announced) => {
                if crossed_min {
                    achievement_unlocked = true;
                    is_first_unlock = true;
                    child_milestones.insert(continent_slug.clone(), continent_explored_count);
                } else if continent_explored_count >= min_required
                    && (continent_explored_count.saturating_sub(last_announced) >= min_required
                        || (continent_explored_count == continent_total_flags
                            && continent_explored_count > last_announced))
                {
                    achievement_unlocked = true;
                    is_first_unlock = last_announced < min_required;
                    child_milestones.insert(continent_slug.clone(), continent_explored_count);
                }
            }
        }
    }

    drop(rt);
    state.persist().await;

    Json(ok_response(ExploreFlagResponseDto {
        progress: snapshot,
        continent_slug,
        newly_explored,
        continent_explored_count,
        continent_total_flags,
        min_required,
        achievement_unlocked,
        is_first_unlock,
    }))
    .into_response()
}

#[derive(Debug, Deserialize, Default)]
pub struct CompleteFlagBuilderRequest {
    #[serde(default)]
    pub built_iso2: Vec<String>,
}

pub async fn complete_memory_match(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
) -> impl IntoResponse {
    let mut rt = state.runtime.write().await;
    let Some(child) = rt.children.get_mut(&child_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };
    child.total_stars += 1;
    let total_stars = child.total_stars;
    drop(rt);
    state.persist().await;

    Json(ok_response(serde_json::json!({
        "stars_earned": 1,
        "total_stars": total_stars
    })))
    .into_response()
}

pub async fn complete_flag_builder(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
    payload: Option<Json<CompleteFlagBuilderRequest>>,
) -> impl IntoResponse {
    let built_codes: Vec<String> = payload
        .map(|Json(p)| p.built_iso2)
        .unwrap_or_default()
        .into_iter()
        .map(|code| code.trim().to_uppercase())
        .filter(|code| state.catalog.flags.iter().any(|f| f.iso2 == *code))
        .collect();

    let now = Utc::now();
    let mut rt = state.runtime.write().await;
    let Some(child) = rt.children.get_mut(&child_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };
    let stars_earned: u32 = 2;
    child.total_stars += stars_earned;
    let total_stars = child.total_stars;

    let child_prog = rt.progress.entry(child_id).or_default();
    let mut newly_explored_count = 0usize;
    for iso in &built_codes {
        let entry = child_prog
            .entry(iso.clone())
            .or_insert_with(|| FlagProgress::new(iso.clone()));
        if entry.mastery_level < 1 {
            newly_explored_count += 1;
        }
        mark_explored(entry, now);
    }

    drop(rt);
    state.persist().await;

    Json(ok_response(serde_json::json!({
        "stars_earned": stars_earned,
        "total_stars": total_stars,
        "built_count": built_codes.len(),
        "newly_explored_count": newly_explored_count
    })))
    .into_response()
}

pub async fn start_session(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
    Json(payload): Json<StartSessionRequest>,
) -> impl IntoResponse {
    let now = Utc::now();
    let rt = state.runtime.read().await;
    let Some(child) = rt.children.get(&child_id).cloned() else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };
    let progress_map = rt.progress.get(&child_id).cloned().unwrap_or_default();
    drop(rt);

    let (targets, distractor_pool) = if payload.scope.scope_type == "daily_review"
        || payload.mode == GameMode::DailyReview
    {
        let explored_world: Vec<_> = state
            .catalog
            .flags
            .iter()
            .filter(|f| {
                progress_map
                    .get(&f.iso2)
                    .map(|p| p.mastery_level >= 1)
                    .unwrap_or(false)
            })
            .cloned()
            .collect();

        if explored_world.len() >= 2 {
            let t = select_daily_review_targets(&explored_world, &progress_map, &child.age_group, now);
            (t, explored_world)
        } else {
            let t = select_daily_review_targets(
                &state.catalog.flags,
                &progress_map,
                &child.age_group,
                now,
            );
            (t, state.catalog.flags.clone())
        }
    } else if payload.scope.scope_type == "world" {
        let explored_world: Vec<_> = state
            .catalog
            .flags
            .iter()
            .filter(|f| {
                progress_map
                    .get(&f.iso2)
                    .map(|p| p.mastery_level >= 1)
                    .unwrap_or(false)
            })
            .cloned()
            .collect();

        // Enforce the same age-based minimum explored flags rule across all continents
        // (Age 3-4: 2, Age 5: 4, Age 6-7: 6)
        let min_required = min_explore_for_child(&child);
        if explored_world.len() < min_required {
            (Vec::new(), Vec::new())
        } else {
            let targets =
                select_smart_pool_targets(&explored_world, &progress_map, &child.age_group);
            (targets, explored_world)
        }
    } else if payload.scope.scope_type == "continent" {
        let Some(ref c_slug) = payload.scope.continent_slug else {
            return (
                StatusCode::BAD_REQUEST,
                Json(err_response("VALIDATION_ERROR", "continent_slug wajib diisi")),
            )
                .into_response();
        };
        let continent_flags: Vec<_> = state
            .catalog
            .flags
            .iter()
            .filter(|f| &f.continent_slug == c_slug)
            .cloned()
            .collect();
        if continent_flags.is_empty() {
            return (
                StatusCode::NOT_FOUND,
                Json(err_response("NOT_FOUND", "Benua tidak ditemukan")),
            )
                .into_response();
        }

        // Only quiz flags that this child has already explored (mastery_level >= 1)
        let explored_pool: Vec<_> = continent_flags
            .iter()
            .filter(|f| {
                progress_map
                    .get(&f.iso2)
                    .map(|p| p.mastery_level >= 1)
                    .unwrap_or(false)
            })
            .cloned()
            .collect();

        // Only unlock continent quiz once child has explored the age-based minimum flags
        // (Age 3-4: 2, Age 5: 4, Age 6-7: 6)
        let min_required = min_explore_for_child(&child);
        if explored_pool.len() < min_required {
            (Vec::new(), Vec::new())
        } else {
            let targets = select_smart_pool_targets(&explored_pool, &progress_map, &child.age_group);
            (targets, explored_pool)
        }
    } else if let Some(ref lvl_id) = payload.scope.level_id {
        let mut pool: Vec<_> = state
            .catalog
            .flags
            .iter()
            .filter(|f| &f.level_id == lvl_id)
            .cloned()
            .collect();
        pool.sort_by_key(|f| f.sort_in_level);
        if pool.is_empty() {
            return (
                StatusCode::NOT_FOUND,
                Json(err_response("NOT_FOUND", "Sub-wilayah tidak ditemukan")),
            )
                .into_response();
        }
        let explored_in_level: Vec<_> = pool
            .iter()
            .filter(|f| {
                progress_map
                    .get(&f.iso2)
                    .map(|p| p.mastery_level >= 1)
                    .unwrap_or(false)
            })
            .cloned()
            .collect();
        let active_pool = if explored_in_level.is_empty() {
            pool.clone()
        } else {
            explored_in_level
        };
        let t = select_smart_pool_targets(&active_pool, &progress_map, &child.age_group);
        let distractors = if active_pool.len() >= 2 {
            active_pool
        } else {
            pool
        };
        (t, distractors)
    } else {
        let t = select_smart_pool_targets(&state.catalog.flags, &progress_map, &child.age_group);
        (t, state.catalog.flags.clone())
    };

    let (questions, layout_hint) =
        build_questions(&targets, &distractor_pool, &progress_map, &child.age_group);

    let session = LearningSession {
        session_id: Uuid::now_v7(),
        child_id,
        mode: payload.mode,
        level_id: payload.scope.level_id,
        age_group: child.age_group,
        ui_locale: child.ui_locale,
        audio_mode: child.audio_mode,
        layout_hint,
        questions,
        answered_indices: HashMap::new(),
        stars_earned: 0,
        started_at: now,
        completed_at: None,
    };

    let mut sessions = state.sessions.write().await;
    sessions.insert(session.session_id.to_string(), session.clone());

    (StatusCode::CREATED, Json(ok_response(session))).into_response()
}

pub async fn submit_attempt(
    State(state): State<Arc<AppState>>,
    Path((child_id, session_id)): Path<(String, String)>,
    Json(payload): Json<SubmitAttemptRequest>,
) -> impl IntoResponse {
    let now = Utc::now();
    let is_correct = payload.target_iso2.eq_ignore_ascii_case(&payload.selected_iso2);

    let mut sessions = state.sessions.write().await;
    let Some(session) = sessions.get_mut(&session_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Sesi tidak ditemukan")),
        )
            .into_response();
    };

    // Idempotent against rapid TV remote OK double-presses
    if session.answered_indices.contains_key(&payload.question_index) {
        return Json(ok_response(serde_json::json!({
            "is_correct": is_correct,
            "duplicate_ignored": true,
            "stars_earned": 0
        })))
        .into_response();
    }

    if !is_correct {
        return Json(ok_response(serde_json::json!({
            "is_correct": false,
            "stars_earned": 0
        })))
        .into_response();
    }

    session.answered_indices.insert(payload.question_index, true);

    let target_iso = payload.target_iso2.to_uppercase();
    let mut rt = state.runtime.write().await;
    let child_prog = rt.progress.entry(child_id.clone()).or_default();
    let entry = child_prog
        .entry(target_iso.clone())
        .or_insert_with(|| FlagProgress::new(target_iso.clone()));

    let outcome = apply_attempt(
        entry,
        payload.wrong_attempts_before_correct,
        payload.hint_used,
        now,
    );

    session.stars_earned += outcome.stars_earned;
    if let Some(child) = rt.children.get_mut(&child_id) {
        child.total_stars += outcome.stars_earned;
    }

    let _response_ms = payload.response_time_ms;
    drop(rt);
    drop(sessions);
    state.persist().await;

    Json(ok_response(serde_json::json!({
        "is_correct": true,
        "stars_earned": outcome.stars_earned,
        "flag_progress": {
            "iso2": target_iso,
            "previous_mastery": outcome.previous_mastery,
            "new_mastery": outcome.new_mastery,
            "stamp_unlocked": outcome.stamp_unlocked,
            "next_review_at": outcome.next_review_at
        }
    })))
    .into_response()
}

pub async fn complete_session(
    State(state): State<Arc<AppState>>,
    Path((_child_id, session_id)): Path<(String, String)>,
) -> impl IntoResponse {
    let mut sessions = state.sessions.write().await;
    let Some(session) = sessions.get_mut(&session_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Sesi tidak ditemukan")),
        )
            .into_response();
    };
    session.completed_at = Some(Utc::now());
    Json(ok_response(serde_json::json!({
        "session_id": session.session_id,
        "stars_earned": session.stars_earned,
        "answered_count": session.answered_indices.len(),
        "total_questions": session.questions.len()
    })))
    .into_response()
}

pub async fn get_passport(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
) -> impl IntoResponse {
    let rt = state.runtime.read().await;
    let Some(child) = rt.children.get(&child_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };
    let progress_map = rt.progress.get(&child_id);

    let mut unlocked_count = 0usize;
    let stamps: Vec<PassportStampDto> = state
        .catalog
        .flags
        .iter()
        .map(|f| {
            let prog = progress_map.and_then(|pm| pm.get(&f.iso2));
            let ml = prog.map(|p| p.mastery_level).unwrap_or(0);
            let unlocked = prog.and_then(|p| p.stamp_unlocked_at).is_some() || ml >= 2;
            if unlocked {
                unlocked_count += 1;
            }
            let stars = match ml {
                0..=1 => 0,
                2 => 1,
                3 => 2,
                _ => 3,
            };
            PassportStampDto {
                iso2: f.iso2.clone(),
                continent_slug: f.continent_slug.clone(),
                name: BilingualText {
                    id: f.name_id.clone(),
                    en: f.name_en.clone(),
                },
                flag_svg_url: f.flag_svg_url.clone(),
                mastery_level: ml,
                stamp_unlocked: unlocked,
                stars,
            }
        })
        .collect();

    Json(ok_response(serde_json::json!({
        "child": child,
        "total_world_flags": state.catalog.flags.len(),
        "unlocked_stamps_count": unlocked_count,
        "stamps": stamps
    })))
    .into_response()
}

pub async fn get_parent_report(
    State(state): State<Arc<AppState>>,
    Path(child_id): Path<String>,
) -> impl IntoResponse {
    let rt = state.runtime.read().await;
    let Some(child) = rt.children.get(&child_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Profil anak tidak ditemukan")),
        )
            .into_response();
    };
    let progress_map = rt.progress.get(&child_id);

    let mut explored_count = 0usize;
    let mut mastered_count = 0usize;
    let mut needs_practice = Vec::new();

    if let Some(pm) = progress_map {
        for (iso, p) in pm {
            if p.mastery_level >= 1 {
                explored_count += 1;
            }
            if p.mastery_level >= 2 {
                mastered_count += 1;
            }
            if p.wrong_count > 0 && p.mastery_level < 3 {
                if let Some(flag) = state.catalog.flags.iter().find(|f| &f.iso2 == iso) {
                    let total = (p.correct_count + p.wrong_count).max(1) as f32;
                    needs_practice.push(serde_json::json!({
                        "iso2": iso,
                        "name": { "id": flag.name_id, "en": flag.name_en },
                        "accuracy_rate": (p.correct_count as f32 / total * 100.0).round() / 100.0,
                        "wrong_count": p.wrong_count
                    }));
                }
            }
        }
    }

    let continent_breakdown: Vec<_> = state
        .catalog
        .continents
        .iter()
        .map(|c| {
            let total = state
                .catalog
                .flags
                .iter()
                .filter(|f| f.continent_slug == c.slug)
                .count();
            let mastered = state
                .catalog
                .flags
                .iter()
                .filter(|f| f.continent_slug == c.slug)
                .filter(|f| {
                    progress_map
                        .and_then(|pm| pm.get(&f.iso2))
                        .map(|p| p.mastery_level >= 2)
                        .unwrap_or(false)
                })
                .count();
            serde_json::json!({
                "continent_slug": c.slug,
                "name": { "id": c.name_id, "en": c.name_en },
                "total": total,
                "mastered": mastered
            })
        })
        .collect();

    Json(ok_response(serde_json::json!({
        "child": child,
        "summary": {
            "total_world_flags": state.catalog.flags.len(),
            "explored_count": explored_count,
            "mastered_count": mastered_count,
            "total_stars": child.total_stars,
            "streak_days": child.current_streak_days
        },
        "needs_practice": needs_practice,
        "continent_breakdown": continent_breakdown
    })))
    .into_response()
}
