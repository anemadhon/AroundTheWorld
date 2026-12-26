CREATE SCHEMA IF NOT EXISTS aroundtheworld;

CREATE TABLE IF NOT EXISTS aroundtheworld.child_stats (
    child_id               TEXT        PRIMARY KEY,
    total_stars            INTEGER     NOT NULL DEFAULT 0 CHECK (total_stars >= 0),
    current_streak_days    INTEGER     NOT NULL DEFAULT 1 CHECK (current_streak_days >= 0),
    profile_fallback_cache JSONB       NULL,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS aroundtheworld.flag_progress (
    child_id            TEXT        NOT NULL
                                    REFERENCES aroundtheworld.child_stats(child_id) ON DELETE CASCADE,
    iso2                CHAR(2)     NOT NULL CHECK (iso2 = UPPER(iso2)),
    mastery_level       SMALLINT    NOT NULL DEFAULT 0 CHECK (mastery_level BETWEEN 0 AND 5),
    correct_count       INTEGER     NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
    wrong_count         INTEGER     NOT NULL DEFAULT 0 CHECK (wrong_count >= 0),
    consecutive_correct SMALLINT    NOT NULL DEFAULT 0 CHECK (consecutive_correct >= 0),
    stamp_unlocked_at   TIMESTAMPTZ NULL,
    last_practiced_at   TIMESTAMPTZ NULL,
    next_review_at      TIMESTAMPTZ NULL,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (child_id, iso2)
);

CREATE INDEX IF NOT EXISTS idx_atw_flag_progress_due_review
    ON aroundtheworld.flag_progress (child_id, next_review_at ASC)
    WHERE next_review_at IS NOT NULL AND mastery_level >= 1;

CREATE INDEX IF NOT EXISTS idx_atw_flag_progress_stamps
    ON aroundtheworld.flag_progress (child_id, stamp_unlocked_at DESC)
    WHERE stamp_unlocked_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_atw_flag_progress_explored
    ON aroundtheworld.flag_progress (child_id, iso2)
    WHERE mastery_level >= 1;

CREATE TABLE IF NOT EXISTS aroundtheworld.explore_milestones (
    child_id             TEXT        NOT NULL
                                     REFERENCES aroundtheworld.child_stats(child_id) ON DELETE CASCADE,
    continent_slug       TEXT        NOT NULL
                                     CHECK (continent_slug IN (
                                         'asia', 'europe', 'north-america',
                                         'south-america', 'africa', 'oceania'
                                     )),
    last_announced_count SMALLINT    NOT NULL DEFAULT 0 CHECK (last_announced_count >= 0),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (child_id, continent_slug)
);
