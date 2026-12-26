export type AgeGroup = "3-4" | "5-7";
export type Locale = "id" | "en";
export type AudioMode = "id" | "en" | "bilingual";
export type Gender = "boy" | "girl" | "unspecified";

export interface BilingualText {
  id: string;
  en: string;
}

export interface ChildAppLink {
  app_id: string;
  app_display_name: string;
  linked_at: string;
  last_active_at: string;
}

export interface ChildProfile {
  id: string;
  nickname: string;
  avatar_id: string;
  age_years: number;
  age_group: AgeGroup;
  gender: Gender;
  profile_completed: boolean;
  ui_locale: Locale;
  audio_mode: AudioMode;
  show_coplay_numbers: boolean;
  daily_limit_minutes: number;
  total_stars: number;
  current_streak_days: number;
  created_at: string;
  created_by_app?: string;
  linked_apps?: ChildAppLink[];
  linked_to_current_app?: boolean;
}

export interface ContinentSummary {
  slug: string;
  name: BilingualText;
  sort_order: number;
  theme_color_hex: string;
  preview_iso2: string[];
  total_flags: number;
  explored_count: number;
  mastered_count: number;
}

export interface LevelFlagMini {
  iso2: string;
  name: BilingualText;
  flag_svg_url: string;
  mastery_level: number;
  stamp_unlocked: boolean;
}

export interface LevelSummary {
  id: string;
  continent_slug: string;
  level_number: number;
  title: BilingualText;
  is_boss_level: boolean;
  total_flags: number;
  explored_count: number;
  mastered_count: number;
  flags: LevelFlagMini[];
}

export interface FlagDetail {
  iso2: string;
  continent_slug: string;
  level_id: string;
  name: BilingualText;
  capital: BilingualText;
  difficulty_tier: number;
  aspect_ratio: string;
  flag_svg_url: string;
  primary_colors: string[];
  pattern: string;
  similar_iso2: string[];
  mnemonic: BilingualText;
  fun_fact: BilingualText;
  map_lat: number;
  map_lng: number;
  mastery_level: number;
  stamp_unlocked: boolean;
}

export interface QuizOption {
  iso2: string;
  flag_svg_url: string;
  name: BilingualText;
}

export interface QuizQuestion {
  question_index: number;
  target_iso2: string;
  target_name: BilingualText;
  mnemonic: BilingualText;
  options: QuizOption[];
}

export interface LearningSession {
  session_id: string;
  child_id: string;
  mode: "listen_pick" | "memory_match" | "daily_review";
  level_id?: string | null;
  age_group: AgeGroup;
  ui_locale: Locale;
  audio_mode: AudioMode;
  layout_hint: "single_row" | "grid_2x2";
  questions: QuizQuestion[];
  stars_earned: number;
}

export interface AttemptResult {
  is_correct: boolean;
  stars_earned: number;
  flag_progress?: {
    iso2: string;
    previous_mastery: number;
    new_mastery: number;
    stamp_unlocked: boolean;
    next_review_at: string;
  };
}

export interface PassportStamp {
  iso2: string;
  continent_slug: string;
  name: BilingualText;
  flag_svg_url: string;
  mastery_level: number;
  stamp_unlocked: boolean;
  stars: number;
}

export interface PassportResponse {
  child: ChildProfile;
  total_world_flags: number;
  unlocked_stamps_count: number;
  stamps: PassportStamp[];
}

export interface ExploreFlagResult {
  iso2: string;
  continent_slug: string;
  newly_explored: boolean;
  mastery_level: number;
  continent_explored_count: number;
  continent_total_flags: number;
  min_required: number;
  achievement_unlocked: boolean;
  is_first_unlock: boolean;
}

export interface DeviceCodeData {
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete: string;
  expires_in: number;
  interval_seconds: number;
}
