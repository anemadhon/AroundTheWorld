use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum AgeGroup {
    #[serde(rename = "3-4")]
    Age3To4,
    #[serde(rename = "5-7")]
    Age5To7,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Locale {
    Id,
    En,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum AudioMode {
    Id,
    En,
    Bilingual,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BilingualText {
    pub id: String,
    pub en: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Continent {
    pub slug: String,
    pub name_id: String,
    pub name_en: String,
    pub sort_order: u8,
    pub theme_color_hex: String,
    pub preview_iso2: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurriculumLevel {
    pub id: String,
    pub continent_slug: String,
    pub level_number: u8,
    pub title_id: String,
    pub title_en: String,
    pub is_boss_level: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FlagRecord {
    pub iso2: String,
    pub continent_slug: String,
    pub level_id: String,
    pub sort_in_level: u8,
    pub name_id: String,
    pub name_en: String,
    pub capital_id: String,
    pub capital_en: String,
    pub difficulty_tier: u8,
    pub aspect_ratio: String,
    pub flag_svg_url: String,
    pub primary_colors: Vec<String>,
    pub pattern: String,
    pub similar_iso2: Vec<String>,
    pub mnemonic_id: String,
    pub mnemonic_en: String,
    pub fun_fact_id: String,
    pub fun_fact_en: String,
    pub map_lat: f64,
    pub map_lng: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SeedDataset {
    pub continents: Vec<Continent>,
    pub levels: Vec<CurriculumLevel>,
    pub flags: Vec<FlagRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum Gender {
    Boy,
    Girl,
    #[default]
    Unspecified,
}

fn default_age_years() -> u8 {
    4
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildAppLink {
    pub app_id: String,
    pub app_display_name: String,
    pub linked_at: DateTime<Utc>,
    pub last_active_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChildProfile {
    pub id: String,
    pub nickname: String,
    pub avatar_id: String,
    #[serde(default = "default_age_years")]
    pub age_years: u8,
    pub age_group: AgeGroup,
    #[serde(default)]
    pub gender: Gender,
    #[serde(default)]
    pub profile_completed: bool,
    pub ui_locale: Locale,
    pub audio_mode: AudioMode,
    pub show_coplay_numbers: bool,
    pub daily_limit_minutes: u16,
    pub total_stars: u32,
    pub current_streak_days: u32,
    pub created_at: DateTime<Utc>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub created_by_app: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub linked_apps: Option<Vec<ChildAppLink>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub linked_to_current_app: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FlagProgress {
    pub iso2: String,
    pub mastery_level: u8,
    pub correct_count: u32,
    pub wrong_count: u32,
    pub consecutive_correct: u8,
    pub stamp_unlocked_at: Option<DateTime<Utc>>,
    pub last_practiced_at: Option<DateTime<Utc>>,
    pub next_review_at: Option<DateTime<Utc>>,
}

impl FlagProgress {
    pub fn new(iso2: String) -> Self {
        Self {
            iso2,
            mastery_level: 0,
            correct_count: 0,
            wrong_count: 0,
            consecutive_correct: 0,
            stamp_unlocked_at: None,
            last_practiced_at: None,
            next_review_at: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum GameMode {
    ListenPick,
    MemoryMatch,
    DailyReview,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuizOptionDto {
    pub iso2: String,
    pub flag_svg_url: String,
    pub name: BilingualText,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuizQuestionDto {
    pub question_index: usize,
    pub target_iso2: String,
    pub target_name: BilingualText,
    pub mnemonic: BilingualText,
    pub options: Vec<QuizOptionDto>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LearningSession {
    pub session_id: Uuid,
    pub child_id: String,
    pub mode: GameMode,
    pub level_id: Option<String>,
    pub age_group: AgeGroup,
    pub ui_locale: Locale,
    pub audio_mode: AudioMode,
    pub layout_hint: String,
    pub questions: Vec<QuizQuestionDto>,
    pub answered_indices: HashMap<usize, bool>,
    pub stars_earned: u32,
    pub started_at: DateTime<Utc>,
    pub completed_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum DeviceCodeStatus {
    Pending,
    Approved,
    Consumed,
    Expired,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceCodeRecord {
    pub device_code: String,
    pub user_code: String,
    pub device_name: String,
    pub status: DeviceCodeStatus,
    pub approved_email: Option<String>,
    pub expires_at: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct ApiMeta {
    pub request_id: String,
    pub version: &'static str,
}

#[derive(Debug, Serialize)]
pub struct ApiSuccess<T: Serialize> {
    pub data: T,
    pub meta: ApiMeta,
}

#[derive(Debug, Serialize)]
pub struct ApiErrorBody {
    pub code: String,
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct ApiErrorResponse {
    pub error: ApiErrorBody,
    pub meta: ApiMeta,
}

pub fn ok_response<T: Serialize>(data: T) -> ApiSuccess<T> {
    ApiSuccess {
        data,
        meta: ApiMeta {
            request_id: format!("req_{}", Uuid::now_v7()),
            version: "1.0",
        },
    }
}

pub fn err_response(code: &str, message: impl Into<String>) -> ApiErrorResponse {
    ApiErrorResponse {
        error: ApiErrorBody {
            code: code.to_string(),
            message: message.into(),
        },
        meta: ApiMeta {
            request_id: format!("req_{}", Uuid::now_v7()),
            version: "1.0",
        },
    }
}
