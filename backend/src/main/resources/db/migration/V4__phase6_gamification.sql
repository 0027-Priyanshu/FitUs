-- FitUs Phase 6 Gamification Schema Migration (Forward-only — does not modify V1-V3)
-- Creates: xp_ledger, achievements, user_achievements.

-- 1. Immutable XP Ledger (idempotent per user + source_type + source_id)
-- Note: distinct source_type values (WORKOUT_BASE, WORKOUT_PLANNED_BONUS,
-- WEEKLY_TARGET_BONUS, ACHIEVEMENT_REWARD, REVERSAL) allow a single workout
-- to earn base + planned bonus without conflict while preventing duplicate awards.
CREATE TABLE xp_ledger (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_type VARCHAR(40)  NOT NULL,
    source_id   UUID         NOT NULL,
    xp_delta    INTEGER      NOT NULL,
    description VARCHAR(200) NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_xp_ledger_idempotency UNIQUE (user_id, source_type, source_id),
    CONSTRAINT chk_xp_ledger_source_type CHECK (
        source_type IN (
            'WORKOUT_BASE',
            'WORKOUT_PLANNED_BONUS',
            'WEEKLY_TARGET_BONUS',
            'ACHIEVEMENT_REWARD',
            'REVERSAL'
        )
    ),
    CONSTRAINT chk_xp_ledger_nonzero CHECK (xp_delta <> 0)
);

CREATE INDEX idx_xp_ledger_user_created ON xp_ledger (user_id, created_at DESC, id DESC);

-- 2. Achievement Catalogue
CREATE TABLE achievements (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    slug         VARCHAR(60)  NOT NULL,
    title        VARCHAR(100) NOT NULL,
    description  VARCHAR(255) NOT NULL,
    category     VARCHAR(30)  NOT NULL,
    tier         VARCHAR(15)  NOT NULL,
    metric_type  VARCHAR(40)  NOT NULL,
    target_value INTEGER      NOT NULL,
    xp_reward    INTEGER      NOT NULL,
    accent       VARCHAR(15)  NOT NULL DEFAULT 'lime',
    CONSTRAINT uq_achievements_slug UNIQUE (slug),
    CONSTRAINT chk_achievements_tier CHECK (tier IN ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM')),
    CONSTRAINT chk_achievements_target CHECK (target_value >= 1),
    CONSTRAINT chk_achievements_xp CHECK (xp_reward >= 0),
    CONSTRAINT chk_achievements_accent CHECK (accent IN ('lime', 'purple', 'dual', 'amber'))
);

-- 3. User Achievement Unlocks (append-only; earned badges are never silently revoked)
CREATE TABLE user_achievements (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    achievement_id UUID        NOT NULL REFERENCES achievements(id) ON DELETE RESTRICT,
    unlocked_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_user_achievements_pair UNIQUE (user_id, achievement_id)
);

CREATE INDEX idx_user_achievements_user ON user_achievements (user_id, unlocked_at DESC);
