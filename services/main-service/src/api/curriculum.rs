use axum::{
    Json,
    extract::{Path, Query, State},
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::IntoResponse,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use crate::models::{BilingualText, err_response, ok_response};
use crate::state::AppState;

#[derive(Debug, Deserialize)]
pub struct ChildFilterQuery {
    pub child_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct FlagListQuery {
    pub continent: Option<String>,
    pub level_id: Option<String>,
    pub search: Option<String>,
    pub child_id: Option<String>,
    pub explored_only: Option<bool>,
}

#[derive(Debug, Serialize)]
pub struct ContinentSummaryDto {
    pub slug: String,
    pub name: BilingualText,
    pub sort_order: u8,
    pub theme_color_hex: String,
    pub preview_iso2: Vec<String>,
    pub total_flags: usize,
    pub explored_count: usize,
    pub mastered_count: usize,
}

#[derive(Debug, Serialize)]
pub struct LevelFlagMiniDto {
    pub iso2: String,
    pub name: BilingualText,
    pub flag_svg_url: String,
    pub mastery_level: u8,
    pub stamp_unlocked: bool,
}

#[derive(Debug, Serialize)]
pub struct LevelSummaryDto {
    pub id: String,
    pub continent_slug: String,
    pub level_number: u8,
    pub title: BilingualText,
    pub is_boss_level: bool,
    pub total_flags: usize,
    pub explored_count: usize,
    pub mastered_count: usize,
    pub flags: Vec<LevelFlagMiniDto>,
}

#[derive(Debug, Serialize)]
pub struct FlagDetailDto {
    pub iso2: String,
    pub continent_slug: String,
    pub level_id: String,
    pub name: BilingualText,
    pub capital: BilingualText,
    pub difficulty_tier: u8,
    pub aspect_ratio: String,
    pub flag_svg_url: String,
    pub primary_colors: Vec<String>,
    pub pattern: String,
    pub similar_iso2: Vec<String>,
    pub mnemonic: BilingualText,
    pub fun_fact: BilingualText,
    pub map_lat: f64,
    pub map_lng: f64,
    pub mastery_level: u8,
    pub stamp_unlocked: bool,
}

pub async fn list_continents(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ChildFilterQuery>,
) -> impl IntoResponse {
    let child_id = q.child_id.unwrap_or_else(|| "guest-default".to_string());
    let runtime = state.runtime.read().await;
    let progress_map = runtime.progress.get(&child_id);

    let items: Vec<ContinentSummaryDto> = state
        .catalog
        .continents
        .iter()
        .map(|c| {
            let cont_flags: Vec<_> = state
                .catalog
                .flags
                .iter()
                .filter(|f| f.continent_slug == c.slug)
                .collect();
            let mut explored = 0;
            let mut mastered = 0;
            if let Some(pm) = progress_map {
                for f in &cont_flags {
                    if let Some(p) = pm.get(&f.iso2) {
                        if p.mastery_level >= 1 {
                            explored += 1;
                        }
                        if p.mastery_level >= 2 {
                            mastered += 1;
                        }
                    }
                }
            }
            ContinentSummaryDto {
                slug: c.slug.clone(),
                name: BilingualText {
                    id: c.name_id.clone(),
                    en: c.name_en.clone(),
                },
                sort_order: c.sort_order,
                theme_color_hex: c.theme_color_hex.clone(),
                preview_iso2: c.preview_iso2.clone(),
                total_flags: cont_flags.len(),
                explored_count: explored,
                mastered_count: mastered,
            }
        })
        .collect();

    let mut headers = HeaderMap::new();
    if let Ok(val) = HeaderValue::from_str(&state.catalog_etag) {
        headers.insert(header::ETAG, val);
    }
    (headers, Json(ok_response(items)))
}

pub async fn list_levels(
    State(state): State<Arc<AppState>>,
    Path(continent_slug): Path<String>,
    Query(q): Query<ChildFilterQuery>,
) -> impl IntoResponse {
    let exists = state
        .catalog
        .continents
        .iter()
        .any(|c| c.slug == continent_slug);
    if !exists {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Benua tidak ditemukan")),
        )
            .into_response();
    }

    let child_id = q.child_id.unwrap_or_else(|| "guest-default".to_string());
    let runtime = state.runtime.read().await;
    let progress_map = runtime.progress.get(&child_id);

    let levels: Vec<LevelSummaryDto> = state
        .catalog
        .levels
        .iter()
        .filter(|l| l.continent_slug == continent_slug)
        .map(|l| {
            let mut flags_in_level: Vec<_> = state
                .catalog
                .flags
                .iter()
                .filter(|f| f.level_id == l.id)
                .collect();
            flags_in_level.sort_by_key(|f| f.sort_in_level);

            let mut explored = 0;
            let mut mastered = 0;
            let mini: Vec<LevelFlagMiniDto> = flags_in_level
                .iter()
                .map(|f| {
                    let prog = progress_map.and_then(|pm| pm.get(&f.iso2));
                    let ml = prog.map(|p| p.mastery_level).unwrap_or(0);
                    let stamped = prog.and_then(|p| p.stamp_unlocked_at).is_some();
                    if ml >= 1 {
                        explored += 1;
                    }
                    if ml >= 2 {
                        mastered += 1;
                    }
                    LevelFlagMiniDto {
                        iso2: f.iso2.clone(),
                        name: BilingualText {
                            id: f.name_id.clone(),
                            en: f.name_en.clone(),
                        },
                        flag_svg_url: f.flag_svg_url.clone(),
                        mastery_level: ml,
                        stamp_unlocked: stamped,
                    }
                })
                .collect();

            LevelSummaryDto {
                id: l.id.clone(),
                continent_slug: l.continent_slug.clone(),
                level_number: l.level_number,
                title: BilingualText {
                    id: l.title_id.clone(),
                    en: l.title_en.clone(),
                },
                is_boss_level: l.is_boss_level,
                total_flags: mini.len(),
                explored_count: explored,
                mastered_count: mastered,
                flags: mini,
            }
        })
        .collect();

    Json(ok_response(levels)).into_response()
}

pub async fn list_flags(
    State(state): State<Arc<AppState>>,
    Query(q): Query<FlagListQuery>,
) -> impl IntoResponse {
    let child_id = q.child_id.unwrap_or_else(|| "guest-default".to_string());
    let runtime = state.runtime.read().await;
    let progress_map = runtime.progress.get(&child_id);
    let search_lc = q.search.as_deref().map(|s| s.to_lowercase());

    let items: Vec<FlagDetailDto> = state
        .catalog
        .flags
        .iter()
        .filter(|f| {
            q.continent
                .as_ref()
                .map(|c| &f.continent_slug == c)
                .unwrap_or(true)
        })
        .filter(|f| q.level_id.as_ref().map(|l| &f.level_id == l).unwrap_or(true))
        .filter(|f| {
            if let Some(ref term) = search_lc {
                f.name_id.to_lowercase().contains(term)
                    || f.name_en.to_lowercase().contains(term)
                    || f.iso2.to_lowercase().contains(term)
            } else {
                true
            }
        })
        .filter(|f| {
            if q.explored_only.unwrap_or(false) {
                progress_map
                    .and_then(|pm| pm.get(&f.iso2))
                    .map(|p| p.mastery_level >= 1)
                    .unwrap_or(false)
            } else {
                true
            }
        })
        .map(|f| {
            let prog = progress_map.and_then(|pm| pm.get(&f.iso2));
            FlagDetailDto {
                iso2: f.iso2.clone(),
                continent_slug: f.continent_slug.clone(),
                level_id: f.level_id.clone(),
                name: BilingualText {
                    id: f.name_id.clone(),
                    en: f.name_en.clone(),
                },
                capital: BilingualText {
                    id: f.capital_id.clone(),
                    en: f.capital_en.clone(),
                },
                difficulty_tier: f.difficulty_tier,
                aspect_ratio: f.aspect_ratio.clone(),
                flag_svg_url: f.flag_svg_url.clone(),
                primary_colors: f.primary_colors.clone(),
                pattern: f.pattern.clone(),
                similar_iso2: f.similar_iso2.clone(),
                mnemonic: BilingualText {
                    id: f.mnemonic_id.clone(),
                    en: f.mnemonic_en.clone(),
                },
                fun_fact: BilingualText {
                    id: f.fun_fact_id.clone(),
                    en: f.fun_fact_en.clone(),
                },
                map_lat: f.map_lat,
                map_lng: f.map_lng,
                mastery_level: prog.map(|p| p.mastery_level).unwrap_or(0),
                stamp_unlocked: prog.and_then(|p| p.stamp_unlocked_at).is_some(),
            }
        })
        .collect();

    Json(ok_response(items))
}

pub async fn get_flag(
    State(state): State<Arc<AppState>>,
    Path(iso2): Path<String>,
    Query(q): Query<ChildFilterQuery>,
) -> impl IntoResponse {
    let iso_upper = iso2.to_uppercase();
    let Some(f) = state.catalog.flags.iter().find(|x| x.iso2 == iso_upper) else {
        return (
            StatusCode::NOT_FOUND,
            Json(err_response("NOT_FOUND", "Bendera tidak ditemukan")),
        )
            .into_response();
    };

    let child_id = q.child_id.unwrap_or_else(|| "guest-default".to_string());
    let runtime = state.runtime.read().await;
    let prog = runtime.progress.get(&child_id).and_then(|pm| pm.get(&f.iso2));

    let dto = FlagDetailDto {
        iso2: f.iso2.clone(),
        continent_slug: f.continent_slug.clone(),
        level_id: f.level_id.clone(),
        name: BilingualText {
            id: f.name_id.clone(),
            en: f.name_en.clone(),
        },
        capital: BilingualText {
            id: f.capital_id.clone(),
            en: f.capital_en.clone(),
        },
        difficulty_tier: f.difficulty_tier,
        aspect_ratio: f.aspect_ratio.clone(),
        flag_svg_url: f.flag_svg_url.clone(),
        primary_colors: f.primary_colors.clone(),
        pattern: f.pattern.clone(),
        similar_iso2: f.similar_iso2.clone(),
        mnemonic: BilingualText {
            id: f.mnemonic_id.clone(),
            en: f.mnemonic_en.clone(),
        },
        fun_fact: BilingualText {
            id: f.fun_fact_id.clone(),
            en: f.fun_fact_en.clone(),
        },
        map_lat: f.map_lat,
        map_lng: f.map_lng,
        mastery_level: prog.map(|p| p.mastery_level).unwrap_or(0),
        stamp_unlocked: prog.and_then(|p| p.stamp_unlocked_at).is_some(),
    };

    Json(ok_response(dto)).into_response()
}
