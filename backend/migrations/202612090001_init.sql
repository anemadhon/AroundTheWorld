-- AroundTheWorld PostgreSQL Initial Schema (Android TV, Kids 3-7, Bilingual ID/EN)

CREATE TYPE age_group_enum AS ENUM ('3-4', '5-7');
CREATE TYPE locale_enum AS ENUM ('id', 'en');
CREATE TYPE audio_mode_enum AS ENUM ('id', 'en', 'bilingual');
CREATE TYPE device_code_status_enum AS ENUM ('pending', 'approved', 'consumed', 'expired');
CREATE TYPE game_mode_enum AS ENUM ('listen_pick', 'memory_match', 'daily_review', 'flag_builder');

CREATE TABLE parents (
    id               UUID PRIMARY KEY,
    email            TEXT NOT NULL UNIQUE,
    password_hash    TEXT NOT NULL,
    preferred_locale locale_enum NOT NULL DEFAULT 'id',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
    id              UUID PRIMARY KEY,
    parent_id       UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
    token_hash      TEXT NOT NULL UNIQUE,
    family_id       UUID NOT NULL,
    client_platform VARCHAR(24) NOT NULL DEFAULT 'android-tv',
    device_name     VARCHAR(64),
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_tokens_parent ON refresh_tokens(parent_id);

CREATE TABLE device_codes (
    id                 UUID PRIMARY KEY,
    device_code_hash   TEXT NOT NULL UNIQUE,
    user_code          VARCHAR(10) NOT NULL UNIQUE,
    device_name        VARCHAR(64) NOT NULL DEFAULT 'Android TV',
    status             device_code_status_enum NOT NULL DEFAULT 'pending',
    approved_parent_id UUID REFERENCES parents(id) ON DELETE CASCADE,
    last_polled_at     TIMESTAMPTZ,
    expires_at         TIMESTAMPTZ NOT NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_device_codes_expires ON device_codes(expires_at);

CREATE TABLE child_profiles (
    id                  UUID PRIMARY KEY,
    parent_id           UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
    nickname            VARCHAR(32) NOT NULL,
    avatar_id           VARCHAR(32) NOT NULL DEFAULT 'explorer_cat',
    age_group           age_group_enum NOT NULL DEFAULT '3-4',
    ui_locale           locale_enum NOT NULL DEFAULT 'id',
    audio_mode          audio_mode_enum NOT NULL DEFAULT 'bilingual',
    show_coplay_numbers BOOLEAN NOT NULL DEFAULT TRUE,
    daily_limit_minutes SMALLINT NOT NULL DEFAULT 15 CHECK (daily_limit_minutes BETWEEN 5 AND 120),
    total_stars         INTEGER NOT NULL DEFAULT 0,
    current_streak_days INTEGER NOT NULL DEFAULT 0,
    last_played_date    DATE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_child_profiles_parent ON child_profiles(parent_id);

CREATE TABLE continents (
    slug            VARCHAR(32) PRIMARY KEY,
    name_id         TEXT NOT NULL,
    name_en         TEXT NOT NULL,
    sort_order      SMALLINT NOT NULL,
    theme_color_hex VARCHAR(7) NOT NULL
);

CREATE TABLE curriculum_levels (
    id              VARCHAR(32) PRIMARY KEY,
    continent_slug  VARCHAR(32) NOT NULL REFERENCES continents(slug),
    level_number    SMALLINT NOT NULL,
    title_id        TEXT NOT NULL,
    title_en        TEXT NOT NULL,
    is_boss_level   BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (continent_slug, level_number)
);

CREATE TABLE flags (
    iso2                CHAR(2) PRIMARY KEY,
    continent_slug      VARCHAR(32) NOT NULL REFERENCES continents(slug),
    level_id            VARCHAR(32) NOT NULL REFERENCES curriculum_levels(id),
    sort_in_level       SMALLINT NOT NULL,
    name_id             TEXT NOT NULL,
    name_en             TEXT NOT NULL,
    capital_id          TEXT NOT NULL,
    capital_en          TEXT NOT NULL,
    difficulty_tier     SMALLINT NOT NULL CHECK (difficulty_tier BETWEEN 1 AND 3),
    aspect_ratio        VARCHAR(12) NOT NULL DEFAULT '3:2',
    flag_svg_url        TEXT NOT NULL,
    mnemonic_id         TEXT NOT NULL,
    mnemonic_en         TEXT NOT NULL,
    fun_fact_id         TEXT NOT NULL,
    fun_fact_en         TEXT NOT NULL,
    primary_colors      TEXT[] NOT NULL,
    pattern             VARCHAR(32) NOT NULL,
    similar_iso2        CHAR(2)[] NOT NULL DEFAULT '{}',
    map_lat             DOUBLE PRECISION NOT NULL,
    map_lng             DOUBLE PRECISION NOT NULL
);
CREATE INDEX idx_flags_continent ON flags(continent_slug);
CREATE INDEX idx_flags_level ON flags(level_id, sort_in_level);

CREATE TABLE child_flag_progress (
    child_id            UUID NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
    flag_iso2           CHAR(2) NOT NULL REFERENCES flags(iso2),
    mastery_level       SMALLINT NOT NULL DEFAULT 0 CHECK (mastery_level BETWEEN 0 AND 5),
    correct_count       INTEGER NOT NULL DEFAULT 0,
    wrong_count         INTEGER NOT NULL DEFAULT 0,
    consecutive_correct SMALLINT NOT NULL DEFAULT 0,
    stamp_unlocked_at   TIMESTAMPTZ,
    last_practiced_at   TIMESTAMPTZ,
    next_review_at      TIMESTAMPTZ,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (child_id, flag_iso2)
);
CREATE INDEX idx_progress_due_review ON child_flag_progress(child_id, next_review_at)
    WHERE mastery_level > 0;

CREATE TABLE learning_sessions (
    id                  UUID PRIMARY KEY,
    child_id            UUID NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
    mode                game_mode_enum NOT NULL,
    level_id            VARCHAR(32) REFERENCES curriculum_levels(id),
    questions_payload   JSONB NOT NULL,
    stars_earned        INTEGER NOT NULL DEFAULT 0,
    started_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at        TIMESTAMPTZ
);
CREATE INDEX idx_sessions_child_started ON learning_sessions(child_id, started_at DESC);

CREATE TABLE session_attempts (
    id                            UUID PRIMARY KEY,
    session_id                    UUID NOT NULL REFERENCES learning_sessions(id) ON DELETE CASCADE,
    question_index                SMALLINT NOT NULL,
    target_iso2                   CHAR(2) NOT NULL REFERENCES flags(iso2),
    selected_iso2                 CHAR(2) NOT NULL REFERENCES flags(iso2),
    is_correct                    BOOLEAN NOT NULL,
    wrong_attempts_before_correct SMALLINT NOT NULL DEFAULT 0,
    hint_used                     BOOLEAN NOT NULL DEFAULT FALSE,
    response_time_ms              INTEGER NOT NULL,
    created_at                    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (session_id, question_index)
);
