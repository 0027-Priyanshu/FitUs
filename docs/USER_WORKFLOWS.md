# FitUs — User Workflows & Interaction Specifications

> **Related Docs:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) | [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) | [DATABASE_DESIGN.md](DATABASE_DESIGN.md)

Every core workflow documents: user actions, frontend responsibilities, backend processing, database interactions, validation, and error handling.

---

## 1. Workflow A — New User Registration & Onboarding

**Journey:** Landing Page → Registration → Login/Session → Profile Setup → Fitness Goal Selection → Dashboard

```mermaid
flowchart LR
    A["Landing Page"] --> B["Register (Email + Password)"]
    B --> C["Verify Email (Required in Prod / Mailpit in Local Dev)"]
    C --> D["Profile Setup (Metrics, Units, Timezone)"]
    D --> E["Goal Selection (Goal, Target Weight, Weekly Days)"]
    E --> F["Calculated Macro/Calorie Preview (Editable)"]
    F --> G["Main Dashboard"]
```

| Layer | Responsibilities |
| :--- | :--- |
| **User Actions** | Clicks "Get Started", enters email/password, completes 2–3 concise onboarding steps (biometrics/units/timezone, fitness goal & weekly target, optional macro review), lands on personalized dashboard. |
| **Frontend** | Client-side Zod validation (email format, password strength meter). Captures browser IANA timezone automatically (`Intl.DateTimeFormat().resolvedOptions().timeZone`) as editable default. Persists onboarding step progress so refresh doesn't restart flow. Redirects incomplete profiles (`onboardingCompletedAt == null`) to `/onboarding`. |
| **Backend** | `POST /api/v1/auth/register` hashes password with Argon2id, creates `users`, initializes empty `user_profiles` + `user_xp` row in one transaction, and sends an email verification token (**Mailpit locally; required for production accounts**). `PUT /api/v1/profile/onboarding` validates biometrics, saves `fitness_goals`, inserts initial `weight_history` entry, computes suggested TDEE/macro targets (Mifflin-St Jeor), sets `onboarding_completed_at`. |
| **Database** | Writes: `users`, `refresh_tokens`, `user_profiles`, `user_xp`, `fitness_goals`, `weight_history`, `audit_logs`. |
| **Validation** | Unique lowercase email; password ≥ 10 chars (with strength rules); realistic height (100–250 cm), weight (25–300 kg), weekly target (1–7), valid IANA timezone string. |
| **Error Handling** | `409 Conflict` if email exists (generic messaging option to curb enumeration where appropriate); inline field-level errors on `400`; resumable state if network fails mid-onboarding. |

---

## 2. Workflow B — Workout Planning & Active Workout Logging

**Journey:** Dashboard → Workout Planner → Select Routine → Start Workout → Record Sets/Reps/Weights → Complete Workout → Save History → Update Analytics

```mermaid
sequenceDiagram
    actor User
    participant Web as Web App (React + Local Draft)
    participant API as Backend API (/api/v1)
    participant DB as PostgreSQL
    participant Outbox as Outbox Worker

    User->>Web: Click "Start Workout" on today's routine
    Web->>Web: Generate session UUID (idempotency key)
    Web->>API: POST /workout-sessions (id, planId, dayId, localDate)
    API->>DB: Insert workout_sessions (IN_PROGRESS)
    API-->>Web: Session DTO + previous set hints per exercise

    loop Each Set Logged
        User->>Web: Enter reps/weight/RPE, tap Complete
        Web->>Web: Save draft to IndexedDB immediately + start Rest Timer
        Web->>API: PUT /workout-sessions/{id}/sets/{setId}
        API->>DB: Upsert workout_sets (idempotent)
        API-->>Web: Saved set confirmation
    end

    User->>Web: Tap "Finish Workout"
    Web->>API: POST /workout-sessions/{id}/complete
    API->>DB: TXN: mark COMPLETED, calc totals + write domain_outbox_events
    API-->>Web: Completed Workout Summary
    Web->>Web: Clear local draft, display Summary

    Outbox->>DB: Process WORKOUT_COMPLETED (SKIP LOCKED)
    Outbox->>DB: Update personal_records + daily_user_stats
    Outbox->>DB: Trigger Achievement Evaluation (Workflow C)
```

| Layer | Responsibilities |
| :--- | :--- |
| **User Actions** | Picks scheduled workout (or blank Quick Workout), records sets/reps/weights/RPE, uses auto-triggered rest timer (+15s/skip/pause), optionally adds/swaps exercises, taps Finish (or Discard). |
| **Frontend** | Generates UUIDs client-side for sessions & sets. Immediately persists active state to `IndexedDB`/`localStorage` so accidental tab close or gym Wi-Fi drop never loses data. Runs timestamp-based rest timer (`endTime - Date.now()`) so backgrounding tabs stays accurate. Pre-fills previous session weight/reps as muted hints. Shows subtle "Syncing / Saved" status pill. |
| **Backend** | Prevents multiple conflicting accidental `IN_PROGRESS` sessions (warns or resumes existing). Upsert endpoint handles retried requests cleanly. On `/complete`: recomputes total working volume (excluding `WARMUP`), duration, estimated kcal (`MET × bodyWeightKg × durationHours`), validates ≥ 1 completed set (or prompts user to abandon empty workout), writes `WORKOUT_COMPLETED` outbox event atomically. |
| **Database** | Reads `workout_plans`, `workout_days`, `workout_exercises`, previous `workout_sets`, `user_profiles`/`weight_history`. Writes `workout_sessions`, `workout_sets`, `domain_outbox_events`. |
| **Validation** | Ownership check (`session.user_id == currentUser`); reps/weight/duration non-negative & sane bounds; RPE between `1.0–10.0`; modifying an already `COMPLETED` workout routes through the explicit **Edit Completed Workout** flow (writes `audit_logs` before/after record, emits `WORKOUT_REVISED`, recalculates `daily_user_stats` and `personal_records`, and **never silently revokes** earned achievements). |
| **Error Handling** | If network fails during set save, set remains queued locally and retries with exponential backoff; user is never blocked from completing their gym set. `409 Conflict` if attempting to double-complete returns existing summary idempotently. |

---

## 3. Workflow C — Achievement Unlocking & XP Gamification

**Journey:** Workout Completion (or PR / Weight Goal) → Validate Event → Evaluate Achievement Conditions → Unlock Badge → Award XP → Update Profile → Show Notification

```mermaid
flowchart TD
    A["Domain Event Written (WORKOUT_COMPLETED / PR_SET / WEIGHT_LOGGED)"] --> B["Outbox Worker Claims Pending Event (FOR UPDATE SKIP LOCKED)"]
    B --> C["Verify Event Integrity & Anti-Abuse Rules"]
    C --> D{"Valid Qualifying Event?"}
    D -- "No (e.g., empty/spam session)" --> Z["Mark Event PROCESSED (No XP / No Badge)"]
    D -- "Yes" --> E["Update Daily Streak (bridge planned rest days) & Weekly Streak + Base XP (Idempotent)"]
    E --> F["Load Active Achievement Definitions for Event Category"]
    F --> G["Compute Progress Value from Verified DB Aggregates"]
    G --> H{"progress >= target AND Not Already Unlocked?"}
    H -- "No" --> I["Upsert Progress Value Only"]
    H -- "Yes" --> J["Insert/Update user_achievements (unlocked_at = now)"]
    J --> K["Insert xp_transactions (Unique idempotency_key)"]
    K --> L["Recompute user_xp.total_xp & Level"]
    L --> M{"Level Increased?"}
    M -- "Yes" --> N["Create LEVEL_UP Notification"]
    M -- "No" --> O["Create ACHIEVEMENT_UNLOCKED Notification"]
    N --> O
    O --> P["Mark Outbox Event PROCESSED"]
    P --> Q["Client Fetches/Receives Notification -> Animated Badge Reveal"]
```

| Layer | Responsibilities |
| :--- | :--- |
| **User Actions** | Completes qualifying fitness activity, views celebratory badge unlock toast/modal (dismissible, reduced-motion safe), inspects unlocked/locked collection and featured badges on Profile. |
| **Frontend** | After workout completion, polls/refetches `/api/v1/notifications?unread=true` briefly (or receives SSE/polling update) to trigger glowing hexagonal badge unlock animation. Clicking toast opens badge detail sheet with tier, earned date, XP awarded, and "Feature on Profile" toggle. |
| **Backend** | Strict server-only evaluation—**zero public endpoint allows clients to claim/unlock an achievement directly**. Uses strategy pattern (`AchievementEvaluator` per `metric_type`) reading real SQL aggregates. Updates **daily workout streak** (bridging planned `is_rest_day` entries) and **weekly target consistency streak** separately using the user's IANA timezone. Anti-abuse check ensures minimum workout threshold and optional daily XP soft cap. Previously unlocked achievements are **never silently revoked** on later workout edits/deletions. |
| **Database** | Updates `user_xp`, `user_achievements`, inserts immutable `xp_transactions` (`idempotency_key = "ACH:{userId}:{achievementId}"` or `"WO:{sessionId}"`), inserts `notifications`, updates `domain_outbox_events`. |
| **Validation** | Event must belong to existing non-deleted domain record. Unique constraints guarantee exact-once unlocks and XP grants even if worker crashes and retries. |
| **Error Handling** | Failed outbox events increment `retry_count` with backoff up to max retries (e.g., 5), then transition to `FAILED` and emit error log/alert for operator inspection—never silently swallowing failed rewards or failing the user's completed workout. |

---

## 4. Workflow D — Nutrition & Water Logging

**Journey:** Dashboard → Nutrition → Search/Add Food → Calculate Nutrition → Update Daily Summary → Display Progress

| Layer | Responsibilities |
| :--- | :--- |
| **User Actions** | Opens Nutrition view (defaulting to today's `local_date`), selects meal slot (`BREAKFAST`/`LUNCH`/`DINNER`/`SNACK`), searches food catalog (~150 initial foods including Indian & vegetarian staples, or picks Recent / Copy Yesterday / creates custom food), enters grams or servings, logs water (`+250 ml` / `+500 ml` / custom). |
| **Frontend** | Debounced food search (300 ms). Live preview of calculated calories/P/C/F as user adjusts quantity before submitting. Optimistic update on water quick-add ring with undo toast. Displays macro progress bars (consumed / target / remaining). |
| **Backend** | `POST /api/v1/nutrition/meals/{mealType}/entries` validates `food_item_id`, reads authoritative per-100g nutrition values from DB, computes final macros server-side (never trusting client macro totals), snapshots `food_name_snapshot` + calculated values into `meal_entries`, updates `daily_user_stats` for `(user_id, local_date)`, and writes `NUTRITION_LOGGED` outbox event. |
| **Database** | Reads `food_items`, `fitness_goals`. Upserts `meals` (`UNIQUE(user_id, local_date, meal_type)`). Inserts `meal_entries` or `water_intake`. Upserts `daily_user_stats`. |
| **Validation** | Quantity > 0 and reasonable upper bound (e.g., ≤ 5,000 g per single entry); water amount `1–5,000 ml`; valid `local_date` (no arbitrary far-future logging). Custom food items scoped strictly to owner unless system-verified. |
| **Error Handling** | If search yields zero results, surface inline "Create Custom Food" CTA directly inside the modal so logging flow never dead-ends. Undo deletes the `meal_entries` / `water_intake` row and updates `daily_user_stats` atomically. |

---

## 5. Workflow E — Fitness Analytics & Progress Review

**Journey:** Dashboard → Analytics → Select Time Range → Retrieve Records → Generate Charts → Review Progress

| Layer | Responsibilities |
| :--- | :--- |
| **User Actions** | Navigates to Analytics, selects time range (`7D`, `30D`, `90D`, `6M`, `1Y`, `ALL`), picks specific exercise for strength progression, reviews weight trend, consistency heatmap, PR timeline, muscle-group distribution, and weekly/monthly report cards. |
| **Frontend** | Sends date range + optional `exerciseId` query params; caches per-range responses via TanStack Query (`staleTime` 2–5 min). Renders responsive Recharts visualizations with custom dark/neon tooltips and clear unit labels (`kg`/`lb`). Shows encouraging empty/sparse states when < 2 data points exist ("Log 1 more session to unlock your trend line!"). |
| **Backend** | Executes indexed PostgreSQL queries / CTEs / window functions over `workout_sets`, `personal_records`, `weight_history`, and `daily_user_stats`. Computes moving average, delta vs. previous period, and muscle-group weighted set counts (`PRIMARY = 1.0`, `SECONDARY = 0.5`). |
| **Database** | Read-only queries hitting covering/partial indexes documented in [DATABASE_DESIGN.md](DATABASE_DESIGN.md#7-indexing-strategy-high-impact-queries). Zero heavy N+1 loops. |
| **Validation** | Bounds check max range for raw set queries; validates `exerciseId` is either system or owned by current user. |
| **Error Handling** | Partial widget failure isolation (if muscle-group chart errors, weight & strength charts still render with independent retry button). |

---

## 6. Cross-Cutting UX Flow States (Required for Every Screen)

Every screen must explicitly implement four UI states—not just the happy path:
1. **Loading:** Skeleton cards matching exact final geometry (no jarring layout shifts).
2. **Empty:** Clear, friendly prompt + primary CTA (e.g., "No workouts yet — Create your first plan or start a Quick Workout").
3. **Error:** Plain-language message + correlation ID (subtle) + Retry button.
4. **Success / Offline Warning:** Clear confirmation toasts and non-blocking banner if offline.
