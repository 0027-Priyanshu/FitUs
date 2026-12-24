-- FitUs Phase 4 Schema Migration (Incremental — does not modify V1)
-- Creates the 8 approved Phase 4 workout management tables:
-- muscle_groups, exercises, exercise_muscle_groups, workout_plans,
-- workout_days, workout_exercises, workout_sessions, workout_sets.
-- Note: Only exercise library tables are used by Phase 4.1 APIs; the remaining
-- tables are schema preparation for Phases 4.3-4.7.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Muscle Groups (static taxonomy)
CREATE TABLE muscle_groups (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    slug        VARCHAR(40)  NOT NULL,
    name        VARCHAR(60)  NOT NULL,
    body_region VARCHAR(30)  NOT NULL,
    CONSTRAINT uq_muscle_groups_slug UNIQUE (slug),
    CONSTRAINT chk_muscle_groups_region CHECK (body_region IN ('UPPER', 'LOWER', 'CORE', 'FULL_BODY'))
);

-- 2. Exercises (global system library + private user-owned custom exercises)
CREATE TABLE exercises (
    id                 UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    slug               VARCHAR(80)   NULL,
    name               VARCHAR(120)  NOT NULL,
    description        TEXT          NULL,
    instructions       TEXT          NULL,
    tips               VARCHAR(255)  NULL,
    category           VARCHAR(30)   NOT NULL,
    equipment          VARCHAR(30)   NOT NULL,
    difficulty         VARCHAR(20)   NOT NULL,
    movement_pattern   VARCHAR(40)   NULL,
    tracking_type      VARCHAR(25)   NOT NULL DEFAULT 'WEIGHT_REPS',
    met_value          NUMERIC(4,2)  NULL,
    media_url          TEXT          NULL,
    source             VARCHAR(40)   NOT NULL DEFAULT 'USER_CREATED',
    license_note       VARCHAR(200)  NULL,
    is_system          BOOLEAN       NOT NULL DEFAULT FALSE,
    created_by_user_id UUID          NULL REFERENCES users(id) ON DELETE CASCADE,
    deleted_at         TIMESTAMPTZ   NULL,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_exercises_slug UNIQUE (slug),
    CONSTRAINT chk_exercises_owner CHECK (
        (is_system = TRUE AND created_by_user_id IS NULL)
        OR (is_system = FALSE AND created_by_user_id IS NOT NULL)
    ),
    CONSTRAINT chk_exercises_category CHECK (
        category IN ('STRENGTH', 'CARDIO', 'MOBILITY', 'PLYOMETRICS', 'CALISTHENICS')
    ),
    CONSTRAINT chk_exercises_equipment CHECK (
        equipment IN ('BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT', 'KETTLEBELL', 'BAND', 'OTHER')
    ),
    CONSTRAINT chk_exercises_difficulty CHECK (
        difficulty IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')
    ),
    CONSTRAINT chk_exercises_tracking_type CHECK (
        tracking_type IN ('WEIGHT_REPS', 'BODYWEIGHT_REPS', 'TIME', 'DISTANCE_TIME')
    ),
    CONSTRAINT chk_exercises_met CHECK (met_value IS NULL OR (met_value >= 1.0 AND met_value <= 25.0))
);

CREATE INDEX idx_exercises_name_trgm ON exercises USING gin (name gin_trgm_ops) WHERE deleted_at IS NULL;
CREATE INDEX idx_exercises_filters ON exercises (category, equipment, difficulty) WHERE deleted_at IS NULL;
CREATE INDEX idx_exercises_owner ON exercises (created_by_user_id) WHERE deleted_at IS NULL AND is_system = FALSE;

-- 3. Exercise Muscle Groups (M:N with PRIMARY/SECONDARY role)
CREATE TABLE exercise_muscle_groups (
    exercise_id     UUID         NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    muscle_group_id UUID         NOT NULL REFERENCES muscle_groups(id) ON DELETE RESTRICT,
    role            VARCHAR(15)  NOT NULL,
    CONSTRAINT pk_exercise_muscle_groups PRIMARY KEY (exercise_id, muscle_group_id),
    CONSTRAINT chk_emg_role CHECK (role IN ('PRIMARY', 'SECONDARY'))
);

CREATE INDEX idx_emg_muscle_exercise ON exercise_muscle_groups (muscle_group_id, exercise_id);

-- 4. Workout Plans (user routines + system templates)
CREATE TABLE workout_plans (
    id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID          NULL REFERENCES users(id) ON DELETE CASCADE,
    name          VARCHAR(120)  NOT NULL,
    description   TEXT          NULL,
    goal_focus    VARCHAR(60)   NULL,
    difficulty    VARCHAR(20)   NOT NULL DEFAULT 'INTERMEDIATE',
    days_per_week SMALLINT      NOT NULL DEFAULT 3,
    is_template   BOOLEAN       NOT NULL DEFAULT FALSE,
    is_active     BOOLEAN       NOT NULL DEFAULT FALSE,
    deleted_at    TIMESTAMPTZ   NULL,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT chk_workout_plans_owner CHECK (
        (is_template = TRUE AND user_id IS NULL)
        OR (is_template = FALSE AND user_id IS NOT NULL)
    ),
    CONSTRAINT chk_workout_plans_difficulty CHECK (
        difficulty IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')
    ),
    CONSTRAINT chk_workout_plans_days_per_week CHECK (days_per_week BETWEEN 1 AND 7)
);

CREATE UNIQUE INDEX uq_workout_plans_one_active
    ON workout_plans (user_id)
    WHERE is_active = TRUE AND deleted_at IS NULL AND is_template = FALSE;
CREATE INDEX idx_workout_plans_user ON workout_plans (user_id, created_at DESC) WHERE deleted_at IS NULL;

-- 5. Workout Days (ordered days + recurring weekday scheduling + rest days)
CREATE TABLE workout_days (
    id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_plan_id   UUID          NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
    name              VARCHAR(100)  NOT NULL,
    day_order         SMALLINT      NOT NULL,
    scheduled_weekday SMALLINT      NULL,
    is_rest_day       BOOLEAN       NOT NULL DEFAULT FALSE,
    notes             VARCHAR(255)  NULL,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_workout_days_order UNIQUE (workout_plan_id, day_order),
    CONSTRAINT chk_workout_days_order CHECK (day_order >= 1),
    CONSTRAINT chk_workout_days_weekday CHECK (scheduled_weekday IS NULL OR scheduled_weekday BETWEEN 1 AND 7)
);

CREATE UNIQUE INDEX uq_workout_days_weekday
    ON workout_days (workout_plan_id, scheduled_weekday)
    WHERE scheduled_weekday IS NOT NULL;

-- 6. Workout Exercises (ordered exercise config inside a workout day)
CREATE TABLE workout_exercises (
    id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_day_id   UUID          NOT NULL REFERENCES workout_days(id) ON DELETE CASCADE,
    exercise_id      UUID          NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
    sort_order       SMALLINT      NOT NULL,
    target_sets      SMALLINT      NOT NULL DEFAULT 3,
    target_reps_min  SMALLINT      NOT NULL DEFAULT 8,
    target_reps_max  SMALLINT      NOT NULL DEFAULT 12,
    target_weight_kg NUMERIC(6,2)  NULL,
    rest_seconds     INTEGER       NOT NULL DEFAULT 90,
    notes            VARCHAR(255)  NULL,
    CONSTRAINT uq_workout_exercises_order UNIQUE (workout_day_id, sort_order),
    CONSTRAINT chk_we_sort_order CHECK (sort_order >= 1),
    CONSTRAINT chk_we_sets CHECK (target_sets BETWEEN 1 AND 30),
    CONSTRAINT chk_we_reps CHECK (target_reps_min >= 1 AND target_reps_max >= target_reps_min),
    CONSTRAINT chk_we_weight CHECK (target_weight_kg IS NULL OR target_weight_kg >= 0),
    CONSTRAINT chk_we_rest CHECK (rest_seconds BETWEEN 0 AND 900)
);

CREATE INDEX idx_workout_exercises_day ON workout_exercises (workout_day_id, sort_order);

-- 7. Workout Sessions (client-generatable UUID, @Version optimistic locking)
CREATE TABLE workout_sessions (
    id                      UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workout_plan_id         UUID           NULL REFERENCES workout_plans(id) ON DELETE SET NULL,
    workout_day_id          UUID           NULL REFERENCES workout_days(id) ON DELETE SET NULL,
    title                   VARCHAR(120)   NOT NULL,
    status                  VARCHAR(20)    NOT NULL DEFAULT 'IN_PROGRESS',
    started_at              TIMESTAMPTZ    NOT NULL DEFAULT now(),
    paused_at               TIMESTAMPTZ    NULL,
    total_paused_seconds    INTEGER        NOT NULL DEFAULT 0,
    completed_at            TIMESTAMPTZ    NULL,
    local_date              DATE           NOT NULL,
    duration_seconds        INTEGER        NOT NULL DEFAULT 0,
    total_volume_kg         NUMERIC(10,2)  NOT NULL DEFAULT 0,
    estimated_calories_kcal INTEGER        NULL,
    notes                   TEXT           NULL,
    rating                  SMALLINT       NULL,
    version                 BIGINT         NOT NULL DEFAULT 0,
    deleted_at              TIMESTAMPTZ    NULL,
    created_at              TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT chk_ws_status CHECK (status IN ('IN_PROGRESS', 'PAUSED', 'COMPLETED', 'ABANDONED')),
    CONSTRAINT chk_ws_completed_at CHECK (completed_at IS NULL OR completed_at >= started_at),
    CONSTRAINT chk_ws_paused_seconds CHECK (total_paused_seconds >= 0),
    CONSTRAINT chk_ws_duration CHECK (duration_seconds >= 0),
    CONSTRAINT chk_ws_volume CHECK (total_volume_kg >= 0),
    CONSTRAINT chk_ws_calories CHECK (estimated_calories_kcal IS NULL OR estimated_calories_kcal >= 0),
    CONSTRAINT chk_ws_rating CHECK (rating IS NULL OR rating BETWEEN 1 AND 5)
);

CREATE UNIQUE INDEX uq_workout_sessions_one_active
    ON workout_sessions (user_id)
    WHERE status IN ('IN_PROGRESS', 'PAUSED') AND deleted_at IS NULL;
CREATE INDEX idx_workout_sessions_history
    ON workout_sessions (user_id, local_date DESC)
    WHERE deleted_at IS NULL AND status = 'COMPLETED';

-- 8. Workout Sets (client-generatable UUID, snapshot preserves history)
CREATE TABLE workout_sets (
    id                     UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_session_id     UUID          NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    exercise_id            UUID          NULL REFERENCES exercises(id) ON DELETE SET NULL,
    exercise_name_snapshot VARCHAR(120)  NOT NULL,
    set_order              SMALLINT      NOT NULL,
    set_type               VARCHAR(20)   NOT NULL DEFAULT 'WORKING',
    reps                   SMALLINT      NULL,
    weight_kg              NUMERIC(6,2)  NULL,
    duration_seconds       INTEGER       NULL,
    distance_meters        NUMERIC(8,2)  NULL,
    rpe                    NUMERIC(3,1)  NULL,
    is_completed           BOOLEAN       NOT NULL DEFAULT FALSE,
    completed_at           TIMESTAMPTZ   NULL,
    notes                  VARCHAR(255)  NULL,
    CONSTRAINT uq_workout_sets_order UNIQUE (workout_session_id, exercise_id, set_order),
    CONSTRAINT chk_wset_order CHECK (set_order >= 1),
    CONSTRAINT chk_wset_type CHECK (set_type IN ('WARMUP', 'WORKING', 'DROPSET', 'FAILURE')),
    CONSTRAINT chk_wset_reps CHECK (reps IS NULL OR reps >= 0),
    CONSTRAINT chk_wset_weight CHECK (weight_kg IS NULL OR weight_kg >= 0),
    CONSTRAINT chk_wset_duration CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
    CONSTRAINT chk_wset_distance CHECK (distance_meters IS NULL OR distance_meters >= 0),
    CONSTRAINT chk_wset_rpe CHECK (rpe IS NULL OR (rpe >= 1.0 AND rpe <= 10.0))
);

CREATE INDEX idx_workout_sets_session ON workout_sets (workout_session_id);
CREATE INDEX idx_workout_sets_exercise ON workout_sets (exercise_id, completed_at DESC) WHERE exercise_id IS NOT NULL;
