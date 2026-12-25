-- FitUs Phase 7 Nutrition Management Schema (Forward-only — does not modify V1-V5)
-- Creates: foods, food_servings, meal_entries, water_logs.
-- Daily macro/calorie/water targets reuse existing fitness_goals table.

-- 1. Foods Catalogue (system Indian/everyday foods + private user custom foods)
CREATE TABLE foods (
    id                 UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    slug               VARCHAR(80)   NULL,
    name               VARCHAR(140)  NOT NULL,
    category           VARCHAR(40)   NOT NULL,
    food_state         VARCHAR(20)   NOT NULL DEFAULT 'PREPARED', -- RAW | PREPARED
    is_vegetarian      BOOLEAN       NOT NULL DEFAULT TRUE,
    region             VARCHAR(20)   NOT NULL DEFAULT 'INDIAN',   -- INDIAN | GLOBAL
    calories_per_100g  NUMERIC(7,2)  NOT NULL,
    protein_per_100g   NUMERIC(7,2)  NOT NULL,
    carbs_per_100g     NUMERIC(7,2)  NOT NULL,
    fat_per_100g       NUMERIC(7,2)  NOT NULL,
    fibre_per_100g     NUMERIC(7,2)  NOT NULL DEFAULT 0,
    sugar_per_100g     NUMERIC(7,2)  NOT NULL DEFAULT 0,
    source             VARCHAR(40)   NOT NULL DEFAULT 'USER_CREATED',
    source_note        VARCHAR(200)  NULL,
    is_system          BOOLEAN       NOT NULL DEFAULT FALSE,
    created_by_user_id UUID          NULL REFERENCES users(id) ON DELETE CASCADE,
    deleted_at         TIMESTAMPTZ   NULL,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_foods_slug UNIQUE (slug),
    CONSTRAINT chk_foods_owner CHECK (
        (is_system = TRUE AND created_by_user_id IS NULL)
        OR (is_system = FALSE AND created_by_user_id IS NOT NULL)
    ),
    CONSTRAINT chk_foods_state CHECK (food_state IN ('RAW', 'PREPARED')),
    CONSTRAINT chk_foods_region CHECK (region IN ('INDIAN', 'GLOBAL')),
    CONSTRAINT chk_foods_nutrients_non_neg CHECK (
        calories_per_100g >= 0 AND protein_per_100g >= 0 AND carbs_per_100g >= 0
        AND fat_per_100g >= 0 AND fibre_per_100g >= 0 AND sugar_per_100g >= 0
    )
);

CREATE INDEX idx_foods_name_trgm ON foods USING gin (name gin_trgm_ops) WHERE deleted_at IS NULL;
CREATE INDEX idx_foods_filters ON foods (category, is_vegetarian, region) WHERE deleted_at IS NULL;
CREATE INDEX idx_foods_owner ON foods (created_by_user_id) WHERE deleted_at IS NULL AND is_system = FALSE;

-- 2. Food Serving Sizes
CREATE TABLE food_servings (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    food_id    UUID         NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
    label      VARCHAR(60)  NOT NULL,
    grams      NUMERIC(7,2) NOT NULL,
    is_default BOOLEAN      NOT NULL DEFAULT FALSE,
    CONSTRAINT chk_food_servings_grams CHECK (grams > 0)
);

CREATE INDEX idx_food_servings_food ON food_servings (food_id);

-- 3. Meal Entries (snapshots preserve historical nutrition integrity)
CREATE TABLE meal_entries (
    id                     UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    food_id                UUID          NULL REFERENCES foods(id) ON DELETE SET NULL,
    local_date             DATE          NOT NULL,
    meal_type              VARCHAR(20)   NOT NULL,
    custom_meal_label      VARCHAR(60)   NULL,
    food_name_snapshot     VARCHAR(140)  NOT NULL,
    serving_label_snapshot VARCHAR(60)   NOT NULL,
    quantity               NUMERIC(7,2)  NOT NULL,
    grams                  NUMERIC(7,2)  NOT NULL,
    calories_kcal          NUMERIC(8,2)  NOT NULL,
    protein_g              NUMERIC(7,2)  NOT NULL,
    carbs_g                NUMERIC(7,2)  NOT NULL,
    fat_g                  NUMERIC(7,2)  NOT NULL,
    fibre_g                NUMERIC(7,2)  NOT NULL DEFAULT 0,
    sugar_g                NUMERIC(7,2)  NOT NULL DEFAULT 0,
    notes                  VARCHAR(255)  NULL,
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT chk_meal_entries_type CHECK (meal_type IN ('BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'CUSTOM')),
    CONSTRAINT chk_meal_entries_qty CHECK (quantity > 0 AND grams > 0),
    CONSTRAINT chk_meal_entries_nutrients_non_neg CHECK (
        calories_kcal >= 0 AND protein_g >= 0 AND carbs_g >= 0
        AND fat_g >= 0 AND fibre_g >= 0 AND sugar_g >= 0
    )
);

CREATE INDEX idx_meal_entries_user_date ON meal_entries (user_id, local_date DESC, meal_type);

-- 4. Daily Water Intake Logs
CREATE TABLE water_logs (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    local_date DATE        NOT NULL,
    amount_ml  INTEGER     NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_water_logs_user_date UNIQUE (user_id, local_date),
    CONSTRAINT chk_water_logs_amount CHECK (amount_ml BETWEEN 0 AND 20000)
);
