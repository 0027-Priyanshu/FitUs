-- FitUs Phase 3 Incremental Schema Migration
-- Creates only the 10 approved Phase 3 tables:
-- users, refresh_tokens, email_verification_tokens, password_reset_tokens,
-- user_profiles, fitness_goals, weight_history, user_xp,
-- domain_outbox_events, audit_logs.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- 1. Users
CREATE TABLE users (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    email             CITEXT       NOT NULL,
    password_hash     TEXT         NOT NULL,
    role              VARCHAR(20)  NOT NULL DEFAULT 'USER',
    status            VARCHAR(30)  NOT NULL DEFAULT 'PENDING_VERIFICATION',
    email_verified_at TIMESTAMPTZ  NULL,
    deleted_at        TIMESTAMPTZ  NULL,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT chk_users_role CHECK (role IN ('USER', 'ADMIN')),
    CONSTRAINT chk_users_status CHECK (status IN ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DELETED'))
);

CREATE INDEX idx_users_active_email ON users (email) WHERE deleted_at IS NULL;

-- 2. Refresh Tokens (hashed opaque tokens with family reuse detection)
CREATE TABLE refresh_tokens (
    id             UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash     VARCHAR(64)  NOT NULL,
    family_id      UUID         NOT NULL,
    device_label   VARCHAR(120) NULL,
    expires_at     TIMESTAMPTZ  NOT NULL,
    revoked_at     TIMESTAMPTZ  NULL,
    replaced_by_id UUID         NULL REFERENCES refresh_tokens(id) ON DELETE SET NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_refresh_tokens_hash UNIQUE (token_hash)
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_family_id ON refresh_tokens (family_id);
CREATE INDEX idx_refresh_tokens_active ON refresh_tokens (user_id, expires_at) WHERE revoked_at IS NULL;

-- 3. Email Verification Tokens (hashed single-use tokens)
CREATE TABLE email_verification_tokens (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(64)  NOT NULL,
    expires_at  TIMESTAMPTZ  NOT NULL,
    consumed_at TIMESTAMPTZ  NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_email_verification_tokens_hash UNIQUE (token_hash)
);

CREATE INDEX idx_email_verification_tokens_user ON email_verification_tokens (user_id);

-- 4. Password Reset Tokens (hashed single-use tokens)
CREATE TABLE password_reset_tokens (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(64)  NOT NULL,
    expires_at  TIMESTAMPTZ  NOT NULL,
    consumed_at TIMESTAMPTZ  NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_password_reset_tokens_hash UNIQUE (token_hash)
);

CREATE INDEX idx_password_reset_tokens_user ON password_reset_tokens (user_id);

-- 5. User Profiles (1:1 with users; canonical metric units internally)
CREATE TABLE user_profiles (
    user_id                  UUID          PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    display_name             VARCHAR(100)  NOT NULL,
    avatar_url               TEXT          NULL,
    date_of_birth            DATE          NULL,
    gender                   VARCHAR(30)   NULL,
    height_cm                NUMERIC(5,2)  NULL,
    current_weight_kg        NUMERIC(5,2)  NULL,
    activity_level           VARCHAR(30)   NULL,
    experience_level         VARCHAR(20)   NULL,
    workout_environment      VARCHAR(40)   NULL,
    preferred_unit_system    VARCHAR(10)   NOT NULL DEFAULT 'METRIC',
    timezone                 VARCHAR(64)   NOT NULL DEFAULT 'UTC',
    theme_preference         VARCHAR(10)   NOT NULL DEFAULT 'DARK',
    weekly_workout_target    SMALLINT      NOT NULL DEFAULT 4,
    notification_preferences JSONB         NOT NULL DEFAULT '{"workoutReminders":true,"streakAlerts":true,"achievementUnlocks":true,"weeklySummary":false}'::jsonb,
    onboarding_completed_at  TIMESTAMPTZ   NULL,
    created_at               TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT chk_profiles_unit_system CHECK (preferred_unit_system IN ('METRIC', 'IMPERIAL')),
    CONSTRAINT chk_profiles_theme CHECK (theme_preference IN ('DARK', 'LIGHT', 'SYSTEM')),
    CONSTRAINT chk_profiles_height CHECK (height_cm IS NULL OR (height_cm >= 100 AND height_cm <= 250)),
    CONSTRAINT chk_profiles_weight CHECK (current_weight_kg IS NULL OR (current_weight_kg >= 25 AND current_weight_kg <= 300)),
    CONSTRAINT chk_profiles_weekly_target CHECK (weekly_workout_target BETWEEN 1 AND 7),
    CONSTRAINT chk_profiles_experience CHECK (experience_level IS NULL OR experience_level IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
    CONSTRAINT chk_profiles_activity CHECK (activity_level IS NULL OR activity_level IN ('SEDENTARY', 'LIGHT', 'MODERATE', 'ACTIVE', 'VERY_ACTIVE'))
);

-- 6. Fitness Goals (at most one active goal per user)
CREATE TABLE fitness_goals (
    id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id               UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    goal_type             VARCHAR(30)   NOT NULL,
    title                 VARCHAR(120)  NULL,
    start_weight_kg       NUMERIC(5,2)  NULL,
    target_weight_kg      NUMERIC(5,2)  NULL,
    target_weekly_rate_kg NUMERIC(4,2)  NULL,
    weekly_workout_target SMALLINT      NULL,
    target_date           DATE          NULL,
    daily_calorie_target  INTEGER       NULL,
    protein_target_g      INTEGER       NULL,
    carbs_target_g        INTEGER       NULL,
    fat_target_g          INTEGER       NULL,
    water_target_ml       INTEGER       NULL,
    status                VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE',
    is_active             BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT chk_goals_type CHECK (goal_type IN ('WEIGHT_LOSS', 'WEIGHT_GAIN', 'MUSCLE_BUILDING', 'GENERAL_FITNESS', 'STRENGTH_IMPROVEMENT', 'MAINTENANCE')),
    CONSTRAINT chk_goals_status CHECK (status IN ('ACTIVE', 'ACHIEVED', 'PAUSED', 'ABANDONED')),
    CONSTRAINT chk_goals_start_weight CHECK (start_weight_kg IS NULL OR (start_weight_kg >= 25 AND start_weight_kg <= 300)),
    CONSTRAINT chk_goals_target_weight CHECK (target_weight_kg IS NULL OR (target_weight_kg >= 25 AND target_weight_kg <= 300)),
    CONSTRAINT chk_goals_weekly_target CHECK (weekly_workout_target IS NULL OR weekly_workout_target BETWEEN 1 AND 7),
    CONSTRAINT chk_goals_calories CHECK (daily_calorie_target IS NULL OR (daily_calorie_target >= 800 AND daily_calorie_target <= 8000)),
    CONSTRAINT chk_goals_water CHECK (water_target_ml IS NULL OR (water_target_ml >= 500 AND water_target_ml <= 10000))
);

CREATE UNIQUE INDEX uq_fitness_goals_one_active ON fitness_goals (user_id) WHERE is_active = TRUE;
CREATE INDEX idx_fitness_goals_user_id ON fitness_goals (user_id, created_at DESC);

-- 7. Weight History (canonical kg internally, dated measurements preserved)
CREATE TABLE weight_history (
    id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    weight_kg     NUMERIC(5,2)  NOT NULL,
    body_fat_pct  NUMERIC(4,1)  NULL,
    recorded_date DATE          NOT NULL,
    recorded_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    source        VARCHAR(20)   NOT NULL DEFAULT 'MANUAL',
    notes         VARCHAR(255)  NULL,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT chk_weight_history_kg CHECK (weight_kg >= 25 AND weight_kg <= 300),
    CONSTRAINT chk_weight_history_bf CHECK (body_fat_pct IS NULL OR (body_fat_pct >= 2 AND body_fat_pct <= 70)),
    CONSTRAINT chk_weight_history_source CHECK (source IN ('MANUAL', 'DEVICE'))
);

CREATE INDEX idx_weight_history_user_date ON weight_history (user_id, recorded_date DESC, recorded_at DESC);

-- 8. User XP (initialized on registration; calculation engine deferred to Phase 6)
CREATE TABLE user_xp (
    user_id                    UUID         PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    total_xp                   BIGINT       NOT NULL DEFAULT 0,
    current_level              INTEGER      NOT NULL DEFAULT 1,
    daily_streak_current       INTEGER      NOT NULL DEFAULT 0,
    daily_streak_longest       INTEGER      NOT NULL DEFAULT 0,
    last_qualifying_local_date DATE         NULL,
    weekly_streak_current      INTEGER      NOT NULL DEFAULT 0,
    weekly_streak_longest      INTEGER      NOT NULL DEFAULT 0,
    last_counted_week_start    DATE         NULL,
    updated_at                 TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT chk_user_xp_non_negative CHECK (
        total_xp >= 0 AND current_level >= 1
        AND daily_streak_current >= 0 AND daily_streak_longest >= 0
        AND weekly_streak_current >= 0 AND weekly_streak_longest >= 0
    )
);

-- 9. Domain Outbox Events (governance table; async processor deferred to Phase 4-6)
CREATE TABLE domain_outbox_events (
    id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type     VARCHAR(80)   NOT NULL,
    aggregate_type VARCHAR(60)   NOT NULL,
    aggregate_id   UUID          NOT NULL,
    payload        JSONB         NOT NULL,
    status         VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    retry_count    INTEGER       NOT NULL DEFAULT 0,
    available_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
    processed_at   TIMESTAMPTZ   NULL,
    CONSTRAINT chk_outbox_status CHECK (status IN ('PENDING', 'PROCESSED', 'FAILED'))
);

CREATE INDEX idx_outbox_pending ON domain_outbox_events (available_at, created_at) WHERE status = 'PENDING';

-- 10. Audit Logs (append-only security & integrity record)
CREATE TABLE audit_logs (
    id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID          NULL,
    action        VARCHAR(80)   NOT NULL,
    entity_type   VARCHAR(60)   NULL,
    entity_id     UUID          NULL,
    metadata      JSONB         NOT NULL DEFAULT '{}'::jsonb,
    request_id    VARCHAR(64)   NULL,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_actor ON audit_logs (actor_user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs (action, created_at DESC);
