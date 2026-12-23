# FitUs — Relational Database Design

> **Related Docs:** [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) | [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) | [SECURITY_STRATEGY.md](SECURITY_STRATEGY.md)

**Target RDBMS:** PostgreSQL 16+ / 17 (managed via **Flyway** SQL migrations)

> **Incremental Rollout Rule:** Do **not** create all proposed tables up front. Introduce tables strictly in the phase that requires them (e.g., auth/profile/outbox in Phase 3, workouts in Phase 4, analytics in Phase 5, achievements in Phase 6, nutrition in Phase 7, AI tables in Phase 8, FCM tokens in Phase 10).

---

## 1. Design Principles & Conventions

| Convention | Standard | Rationale |
| :--- | :--- | :--- |
| **Primary Keys** | `UUID` (`gen_random_uuid()`) | Safe for client-side offline idempotency (`workout_sessions`, `workout_sets`), avoids enumerable IDs (`/workouts/123` IDOR hints), simplifies future Android sync & merges. |
| **Naming** | `snake_case` tables (plural) and columns | PostgreSQL convention; zero quoting headaches. |
| **Timestamps** | `TIMESTAMPTZ` stored in UTC (`created_at`, `updated_at`) | Immune to DST bugs and server timezone drift. |
| **Calendar Dates** | `local_date DATE` alongside `TIMESTAMPTZ` on daily user logs | Preserves the exact calendar day a workout, meal, or water log occurred in the user's timezone—essential for accurate streaks and daily summaries. |
| **Canonical Units** | Metric only: `kg`, `cm`, `meters`, `kcal`, `grams`, `ml` | Prevents mixed-unit analytics bugs; convert to `lb`/`ft-in` strictly at the UI layer. |
| **Numeric Precision** | `NUMERIC(p, s)` for weights, macros, distances, calories | Avoids floating-point rounding drift (`0.1 + 0.2`). |
| **Soft Deletion** | `deleted_at TIMESTAMPTZ NULL` on user-visible domain records (`users`, `exercises`, `workout_plans`, `workout_sessions`, `food_items`) | Preserves referential integrity & undo safety; filtered out via partial indexes `WHERE deleted_at IS NULL`. |
| **Historical Snapshots** | Snapshot `food_name_snapshot` + computed macros on `meal_entries` | Editing or archiving a catalog food item never rewrites past nutrition reports. |
| **Ledger Immutability** | Append-only `xp_transactions` & `audit_logs` | Full auditability and duplicate-XP prevention via unique `idempotency_key`. |

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--|| USER_PROFILES : "has profile"
    USERS ||--o{ REFRESH_TOKENS : "owns sessions"
    USERS ||--o{ FITNESS_GOALS : "sets goals"
    USERS ||--o{ WEIGHT_HISTORY : "logs weight"
    USERS ||--o{ WORKOUT_PLANS : "creates plans"
    USERS ||--o{ WORKOUT_SESSIONS : "performs"
    USERS ||--o{ PERSONAL_RECORDS : "achieves"
    USERS ||--|| USER_XP : "tracks level"
    USERS ||--o{ XP_TRANSACTIONS : "earns ledger"
    USERS ||--o{ USER_ACHIEVEMENTS : "progresses"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ MEALS : "logs"
    USERS ||--o{ WATER_INTAKE : "tracks"
    USERS ||--o{ DAILY_USER_STATS : "aggregates"
    USERS ||--o{ EXERCISES : "creates custom"
    USERS ||--o{ FOOD_ITEMS : "creates custom"

    MUSCLE_GROUPS ||--o{ EXERCISE_MUSCLE_GROUPS : "classifies"
    EXERCISES ||--o{ EXERCISE_MUSCLE_GROUPS : "targets"

    WORKOUT_PLANS ||--o{ WORKOUT_DAYS : "contains"
    WORKOUT_DAYS ||--o{ WORKOUT_EXERCISES : "schedules"
    EXERCISES ||--o{ WORKOUT_EXERCISES : "referenced in"

    WORKOUT_PLANS ||--o{ WORKOUT_SESSIONS : "instantiates"
    WORKOUT_DAYS ||--o{ WORKOUT_SESSIONS : "optionally links"
    WORKOUT_SESSIONS ||--o{ WORKOUT_SETS : "records"
    EXERCISES ||--o{ WORKOUT_SETS : "performed as"
    EXERCISES ||--o{ PERSONAL_RECORDS : "measured for"
    WORKOUT_SETS ||--o| PERSONAL_RECORDS : "triggers"

    ACHIEVEMENTS ||--o{ USER_ACHIEVEMENTS : "awarded as"

    MEALS ||--o{ MEAL_ENTRIES : "contains"
    FOOD_ITEMS ||--o{ MEAL_ENTRIES : "snapshotted into"

    USERS {
        uuid id PK
        citext email UK
        text password_hash
        varchar role
        varchar status
        timestamptz email_verified_at
        timestamptz deleted_at
    }

    USER_PROFILES {
        uuid user_id PK, FK
        varchar display_name
        date date_of_birth
        varchar biological_sex
        numeric height_cm
        varchar activity_level
        varchar experience_level
        varchar preferred_unit_system
        varchar timezone
        smallint weekly_workout_target
        timestamptz onboarding_completed_at
    }

    REFRESH_TOKENS {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        uuid family_id
        timestamptz expires_at
        timestamptz revoked_at
    }

    FITNESS_GOALS {
        uuid id PK
        uuid user_id FK
        varchar goal_type
        numeric start_weight_kg
        numeric target_weight_kg
        int daily_calorie_target
        int protein_target_g
        int carbs_target_g
        int fat_target_g
        int water_target_ml
        boolean is_active
        varchar status
    }

    WEIGHT_HISTORY {
        uuid id PK
        uuid user_id FK
        numeric weight_kg
        numeric body_fat_pct
        date recorded_date
        timestamptz recorded_at
        varchar source
    }

    MUSCLE_GROUPS {
        uuid id PK
        varchar slug UK
        varchar name
        varchar body_region
    }

    EXERCISES {
        uuid id PK
        varchar slug UK
        varchar name
        varchar category
        varchar equipment
        varchar difficulty
        varchar tracking_type
        numeric met_value
        varchar source
        varchar license_note
        boolean is_system
        uuid created_by_user_id FK
        timestamptz deleted_at
    }

    EXERCISE_MUSCLE_GROUPS {
        uuid exercise_id PK, FK
        uuid muscle_group_id PK, FK
        varchar role
    }

    WORKOUT_PLANS {
        uuid id PK
        uuid user_id FK
        varchar name
        varchar goal_focus
        smallint days_per_week
        boolean is_template
        boolean is_active
        timestamptz deleted_at
    }

    WORKOUT_DAYS {
        uuid id PK
        uuid workout_plan_id FK
        varchar name
        smallint day_order
        smallint scheduled_weekday
        boolean is_rest_day
    }

    WORKOUT_EXERCISES {
        uuid id PK
        uuid workout_day_id FK
        uuid exercise_id FK
        smallint sort_order
        smallint target_sets
        smallint target_reps_min
        smallint target_reps_max
        numeric target_weight_kg
        int rest_seconds
    }

    WORKOUT_SESSIONS {
        uuid id PK
        uuid user_id FK
        uuid workout_plan_id FK
        uuid workout_day_id FK
        varchar title
        varchar status
        timestamptz started_at
        timestamptz completed_at
        date local_date
        int duration_seconds
        numeric total_volume_kg
        int estimated_calories_kcal
        timestamptz deleted_at
    }

    WORKOUT_SETS {
        uuid id PK
        uuid workout_session_id FK
        uuid exercise_id FK
        smallint set_order
        varchar set_type
        smallint reps
        numeric weight_kg
        int duration_seconds
        numeric distance_meters
        numeric rpe
        boolean is_completed
        numeric estimated_1rm_kg
    }

    PERSONAL_RECORDS {
        uuid id PK
        uuid user_id FK
        uuid exercise_id FK
        uuid workout_set_id FK
        varchar record_type
        numeric value
        numeric previous_value
        boolean is_current
        timestamptz achieved_at
    }

    ACHIEVEMENTS {
        uuid id PK
        varchar code UK
        varchar title
        varchar category
        varchar tier
        varchar metric_type
        numeric target_value
        int xp_reward
        varchar badge_shape
        varchar accent_theme
    }

    USER_ACHIEVEMENTS {
        uuid id PK
        uuid user_id FK
        uuid achievement_id FK
        numeric progress_value
        timestamptz unlocked_at
        boolean is_featured
    }

    USER_XP {
        uuid user_id PK, FK
        bigint total_xp
        int current_level
        int daily_streak_current
        int daily_streak_longest
        date last_qualifying_local_date
        int weekly_streak_current
        int weekly_streak_longest
        date last_counted_week_start
    }

    XP_TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        varchar source_type
        uuid source_id
        int xp_delta
        varchar idempotency_key UK
        timestamptz created_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        varchar type
        varchar title
        text body
        jsonb payload
        timestamptz read_at
    }

    FOOD_ITEMS {
        uuid id PK
        varchar name
        varchar region_tag
        varchar source
        varchar source_reference
        varchar license_note
        numeric serving_size_g
        numeric calories_per_100g
        numeric protein_per_100g
        numeric carbs_per_100g
        numeric fat_per_100g
        boolean is_verified
        uuid created_by_user_id FK
        timestamptz deleted_at
    }

    MEALS {
        uuid id PK
        uuid user_id FK
        date local_date
        varchar meal_type
    }

    MEAL_ENTRIES {
        uuid id PK
        uuid meal_id FK
        uuid food_item_id FK
        varchar food_name_snapshot
        numeric quantity_g
        numeric servings
        numeric calories_kcal
        numeric protein_g
        numeric carbs_g
        numeric fat_g
    }

    WATER_INTAKE {
        uuid id PK
        uuid user_id FK
        date local_date
        int amount_ml
        timestamptz logged_at
    }

    DAILY_USER_STATS {
        uuid user_id PK, FK
        date local_date PK
        int workouts_completed
        numeric total_volume_kg
        int estimated_calories_burned
        int active_minutes
        numeric calories_consumed
        numeric protein_g
        numeric carbs_g
        numeric fat_g
        int water_ml
    }
```

---

## 3. Infrastructure & Governance Tables (Supporting Schema)

Not pictured in the core domain ER diagram to keep it readable:

| Table | Key Columns | Purpose |
| :--- | :--- | :--- |
| `domain_outbox_events` | `id`, `event_type`, `aggregate_type`, `aggregate_id`, `payload JSONB`, `status`, `retry_count`, `available_at`, `created_at`, `processed_at` | Guaranteed at-least-once event delivery for analytics, achievements, and notifications. |
| `password_reset_tokens` | `id`, `user_id FK`, `token_hash UK`, `expires_at`, `used_at` | Single-use secure password reset flow. |
| `email_verification_tokens` | `id`, `user_id FK`, `token_hash UK`, `expires_at`, `used_at` | Account email verification. |
| `audit_logs` | `id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `metadata JSONB`, `request_id`, `created_at` | Security & domain audit history (login failures, password change, role update, **completed workout edits/deletions with before/after summary**, admin catalog edits, account deletion). |

> **Deferred Tables (Do NOT create in Phases 1–7):** `ai_conversations`, `ai_messages`, `knowledge_embeddings` (Phase 8 `pgvector`), and `device_tokens` (Phase 10 FCM).

---

## 4. Relationship Summary

### One-to-One (1:1)
- `users` ↔ `user_profiles` (shared PK `user_id`)
- `users` ↔ `user_xp` (shared PK `user_id`)
- `workout_sets` ↔ `personal_records` (optional 1:0..1 per record type; nullable `workout_set_id` with `ON DELETE SET NULL`)

### One-to-Many (1:N)
- `users` → `refresh_tokens`, `fitness_goals`, `weight_history`, `workout_plans`, `workout_sessions`, `personal_records`, `xp_transactions`, `notifications`, `meals`, `water_intake`, `daily_user_stats`
- `workout_plans` → `workout_days` → `workout_exercises`
- `workout_sessions` → `workout_sets`
- `meals` → `meal_entries`
- `achievements` → `user_achievements`

### Many-to-Many (M:N)
- `exercises` ↔ `muscle_groups` via **`exercise_muscle_groups`** (carries `role`: `PRIMARY` | `SECONDARY`).
- `users` ↔ `achievements` via **`user_achievements`** (carries `progress_value`, `unlocked_at`, `is_featured`).

---

## 5. Key Constraints & Integrity Rules

| Table | Constraint | Purpose |
| :--- | :--- | :--- |
| `users` | `UNIQUE (email)` using `CITEXT` (or `LOWER(email)` unique index) | Prevents duplicate accounts differing only in casing. |
| `fitness_goals` | Partial unique index `(user_id) WHERE is_active = true` | Guarantees at most one active fitness goal per user. |
| `workout_plans` | Partial unique index `(user_id) WHERE is_active = true AND deleted_at IS NULL` | Guarantees one active primary plan per user (if product allows multiple active schedules later, relax cleanly). |
| `workout_sessions` | `CHECK (status IN ('IN_PROGRESS','COMPLETED','ABANDONED'))`; `CHECK (completed_at IS NULL OR completed_at >= started_at)` | Prevents invalid state transitions and negative durations. |
| `workout_sets` | `CHECK (reps IS NULL OR reps >= 0)`, `CHECK (weight_kg IS NULL OR weight_kg >= 0)`, `CHECK (rpe IS NULL OR rpe BETWEEN 1.0 AND 10.0)` | Rejects garbage numeric input at DB boundary. |
| `personal_records` | Partial unique index `(user_id, exercise_id, record_type) WHERE is_current = true` | Guarantees exactly one current PR per user/exercise/type while keeping full historical PR timeline. |
| `user_achievements` | `UNIQUE (user_id, achievement_id)` | Prevents duplicate badge records. |
| `xp_transactions` | `UNIQUE (idempotency_key)` | Guarantees zero duplicate XP grants on event replay/retry. |
| `meals` | `UNIQUE (user_id, local_date, meal_type)` | One clean bucket per Breakfast/Lunch/Dinner/Snack per calendar day. |
| `water_intake` | `CHECK (amount_ml > 0 AND amount_ml <= 5000)` | Prevents invalid negative/typo entries. |
| `workout_exercises` / `workout_sets` | `ON DELETE SET NULL` on `workout_sessions.workout_plan_id` / `workout_day_id` | Deleting a plan never destroys past workout history! |

---

## 6. Normalization & Read-Model Trade-off

- **Core Write Tables (3NF):** Normalized cleanly so updates happen in one place (e.g., exercise names, muscle groups, plan templates).
- **Intentional Denormalization (Pragmatic):**
  1. `workout_sessions.total_volume_kg`, `duration_seconds`, `estimated_calories_kcal` — cached on completion for fast history lists (recomputable from `workout_sets`).
  2. `workout_sets.estimated_1rm_kg` — computed on save/completion for instant strength-curve queries.
  3. `meal_entries` macro snapshots (`calories_kcal`, `protein_g`, `carbs_g`, `fat_g`, `food_name_snapshot`) — required for historical accuracy.
  4. `daily_user_stats` — **rebuildable read-model** keyed by `(user_id, local_date)` so the main dashboard renders in a single primary-key lookup instead of scanning 5 tables.

---

## 7. Indexing Strategy (High-Impact Queries)

| Query Pattern | Index |
| :--- | :--- |
| Workout history & streak checks | `workout_sessions (user_id, local_date DESC) WHERE deleted_at IS NULL AND status = 'COMPLETED'` |
| Active/in-progress workout lookup | `workout_sessions (user_id) WHERE status = 'IN_PROGRESS' AND deleted_at IS NULL` |
| Exercise strength progression chart | `workout_sets (exercise_id, completed_at DESC) INCLUDE (weight_kg, reps, estimated_1rm_kg, set_type)` + FK index `(workout_session_id)` |
| Exercise library search & filters | `GIN` trigram index (`pg_trgm`) on `exercises.name` + B-tree on `(category, equipment, difficulty) WHERE deleted_at IS NULL` |
| Muscle-group filter & distribution | `exercise_muscle_groups (muscle_group_id, exercise_id)` |
| Food item autocomplete search | `GIN` trigram index (`pg_trgm`) on `food_items.name WHERE deleted_at IS NULL` + B-tree `(region_tag, is_verified)` |
| Weight trend chart | `weight_history (user_id, recorded_date DESC)` |
| Unread notifications badge | `notifications (user_id, created_at DESC) WHERE read_at IS NULL` |
| Outbox worker polling | `domain_outbox_events (available_at, created_at) WHERE status = 'PENDING'` |
| Refresh token rotation lookup | `refresh_tokens (token_hash)` (unique) + `(family_id)` |

---

## 8. Seed Data Plan, Licensing & Provenance

Initial Flyway seed targets (created incrementally when Phases 4 and 7 land):

| Catalog | Initial Target Size | Content Scope | Licensing & Provenance Rule |
| :--- | :--- | :--- | :--- |
| **System Exercises** (`exercises`, `muscle_groups`) | **~80–120 exercises** | Balanced across strength, bodyweight, cardio, mobility, and major muscle groups/equipment. | Store original/authored descriptions with `source` and `license_note`; do **not** copy copyrighted third-party exercise guides or media without explicit permission. |
| **Common Food Items** (`food_items`) | **~150 common foods** | Core global staples plus **Indian foods and vegetarian options** (e.g., dal, paneer, roti, rice, idli, poha, curd, chickpeas, sprouts, seasonal produce). | Populate `region_tag` (`GLOBAL`/`INDIAN`), `source`, `source_reference`, and `license_note` per record; verify licensing before importing any external dataset (e.g., IFCT 2017). |
| **Achievements** (`achievements`) | Initial Bronze–Platinum catalog | Streaks (daily & weekly), workouts, volume, calories, PRs, transformation, nutrition. | Original FitUs definitions seeded declaratively. |

---

## 9. Streak Storage Note (Daily vs. Weekly)

`user_xp` stores **both** streak tracks independently so neither conflates the other:
- **Daily Workout Streak (`daily_streak_current`, `daily_streak_longest`, `last_qualifying_local_date`):** Increments on consecutive qualifying workout days in the user's IANA timezone, **bridging scheduled `is_rest_day = true` days** from the active plan so planned recovery does not break the streak.
- **Weekly Consistency Streak (`weekly_streak_current`, `weekly_streak_longest`, `last_counted_week_start`):** Increments each ISO week (Mon–Sun in user's timezone) where completed qualifying workouts meet `user_profiles.weekly_workout_target`.

---

## 10. Audit, Retention & Account Deletion Policy

- **Soft Delete Grace Window:** Deleted workouts/plans/custom items retain `deleted_at` for 30 days (enabling undo or admin recovery), then purged by scheduled cleanup if unreferenced.
- **Account Deletion (Right to Erasure):**
  1. Immediately mark `users.status = 'DELETED'`, revoke all `refresh_tokens`, anonymize PII (`email` → tombstoned hash), and block login.
  2. Within the scheduled purge window (e.g., 30 days or immediate on explicit confirmation), hard-delete/cascade user-owned fitness, nutrition, notification, and profile rows.
  3. Retain anonymized/aggregated security audit logs per legal/security retention policy (e.g., 90–180 days).
- **Backup Strategy:** Daily automated PostgreSQL snapshots + WAL/point-in-time recovery (minimum 7–14 days rolling retention on managed Postgres), with quarterly restore verification drill.
