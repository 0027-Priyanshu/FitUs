# FitUs — Product Requirements Document (PRD)

> **Related Docs:** [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) | [DATABASE_DESIGN.md](DATABASE_DESIGN.md) | [USER_WORKFLOWS.md](USER_WORKFLOWS.md)

Priority labels used throughout this document:
- **P0 (MVP Core):** Required for initial stable web release.
- **P1 (Core Enhancement):** Strongly expected in web v1.0 phases before Android launch.
- **P2 (Future Phase):** Deferred to Phase 8+ or post-v1.0 backlog.

---

## 1. Functional Requirements by Module

### Module A — User Management & Onboarding

| ID | Requirement | Priority | Notes |
| :--- | :--- | :--- | :--- |
| FR-UM-01 | Register account with email and password (email uniqueness case-insensitive). | P0 | Strong password policy; **email verification mandatory for production accounts** (tested locally via **Mailpit**). |
| FR-UM-02 | Login, refresh session silently, logout current device, and logout all devices. | P0 | See [SECURITY_STRATEGY.md](SECURITY_STRATEGY.md) for JWT + rotating refresh token design. |
| FR-UM-03 | Password reset via time-limited single-use email token. | P1 | Essential before public beta. |
| FR-UM-04 | Guided onboarding capturing display name, height, current weight, DOB (or age), optional biological sex (for BMR calculation), experience level, activity level, timezone, and unit system (`METRIC`/`IMPERIAL`). | P0 | Resumable if user exits mid-flow. |
| FR-UM-05 | Fitness goal selection (`FAT_LOSS`, `MUSCLE_GAIN`, `STRENGTH`, `ENDURANCE`, `GENERAL_FITNESS`, `MAINTENANCE`) with optional target weight, weekly rate, and target date. | P0 | Drives suggested daily calorie/macro targets (user can manually override). |
| FR-UM-06 | Workout preferences (weekly workout target days, preferred rest timer default, default equipment focus). | P1 | Used for dashboard targets and quick routine filtering. |
| FR-UM-07 | Account settings (theme Dark/Light/System, units `kg`/`lb` & `cm`/`ft-in`, timezone, notification preferences, privacy). | P0 | Units change display only; canonical DB values remain metric. |
| FR-UM-08 | Data export (JSON/CSV of workouts, weight, nutrition) and self-service account deletion. | P1 | Required for user trust and privacy compliance (DPDP/GDPR readiness). |

---

### Module B — Fitness Dashboard

| ID | Requirement | Priority | Notes |
| :--- | :--- | :--- | :--- |
| FR-DB-01 | Personalized greeting, current date (in user's timezone), **separate daily workout streak & weekly consistency streak counters**, and XP/level progress indicator. | P0 | Read from fast aggregated endpoints. |
| FR-DB-02 | Daily activity summary card: workout status today, estimated calories burned, active minutes, calories consumed vs. target, water intake vs. target. | P0 | Gracefully handles empty state for new users. |
| FR-DB-03 | Today's scheduled workout preview with one-click **Start Workout** action. | P0 | Falls back to "Choose a routine / Quick Workout" on rest days or when no plan is active. |
| FR-DB-04 | Weekly activity strip (Mon–Sun completion dots/bars vs. weekly workout target). | P0 | Derived from `local_date` in user's timezone. |
| FR-DB-05 | Recent achievements showcase (latest unlocked + closest-to-unlock progress card). | P1 | Delivered in Phase 6; layout slot reserved in Phase 2. |
| FR-DB-06 | Quick-access actions: Start Workout, Log Weight, Log Meal, Add Water, Browse Exercises. | P0 | Accessible within 1 click/tap from desktop & mobile nav. |
| FR-DB-07 | Fitness goal progress indicator (e.g., current vs. target weight, weekly workout goal). | P1 | Uses latest `weight_history` entry. |

---

### Module C — Workout Management

| ID | Requirement | Priority | Notes |
| :--- | :--- | :--- | :--- |
| FR-WM-01 | Searchable, filterable **Exercise Library** by name, category (`STRENGTH`, `CARDIO`, `MOBILITY`, `PLYOMETRICS`, `CALISTHENICS`), primary/secondary muscle group, equipment, and difficulty. | P0 | Initially seeded with **~80–120** original/licensed exercises with source & license metadata; supports pagination. |
| FR-WM-02 | Exercise detail view: instructions, primary/secondary muscles, tracking type (`WEIGHT_REPS`, `BODYWEIGHT_REPS`, `TIME`, `DISTANCE_TIME`), media placeholder, personal best, and user's recent history for that exercise. | P0 | Supports future video/animation assets. |
| FR-WM-03 | Users can create, edit, and archive **custom exercises** (private to the user; isolated from global catalog). | P1 | Prevents library gaps while preserving global catalog integrity. |
| FR-WM-04 | Create, edit, duplicate, archive, and delete **workout routines/plans** containing ordered workout days (optional weekday mapping and rest-day flag) and ordered exercises with target sets, rep range, optional target weight, rest duration, and notes. | P0 | System starter templates available to clone. |
| FR-WM-05 | **Weekly workout schedule** assigning workout days to weekdays (Mon–Sun), with ability to move/swap days ad hoc. | P0 | Supports flexible users who don't strictly follow fixed days. |
| FR-WM-06 | **Active workout session**: start from planned day or blank quick workout; log sets with reps, weight, duration/distance, set type (`WARMUP`, `WORKING`, `DROPSET`, `FAILURE`), and optional RPE (`1–10`); pre-fill previous session values as hints; add/remove/swap exercises mid-workout. | P0 | Client-generated UUIDs ensure idempotent saves. Local draft persistence protects against refresh/network loss. |
| FR-WM-07 | Built-in **rest timer** triggered automatically after completing a set, with pause/skip/+15s/-15s controls, visual ring, and optional audio/browser notification cue. | P0 | Must run accurately even when tab is backgrounded (timestamp-based, not naive `setInterval` decrement). |
| FR-WM-08 | **Complete workout** action calculating duration, total working volume, estimated calories burned (clearly labeled as formula-based MET estimate), and triggering PR checks + domain events. Option to discard/abandon session. | P0 | Atomic completion prevents partial writes. |
| FR-WM-09 | Chronological **workout history** with filtering by date range/plan and full set-by-set session summary view. | P0 | Soft-deleted workouts excluded from active stats. |
| FR-WM-10 | Admin endpoints/tools to curate global system exercises and starter workout plan templates. | P1 | Protected by `ADMIN` role. |

---

### Module D — Fitness Analytics

| ID | Requirement | Priority | Notes |
| :--- | :--- | :--- | :--- |
| FR-AN-01 | **Body weight progression**: log weight entries (plus optional body fat %), view trend line with optional moving average and target weight reference line. | P0 | Metric-stored, displayed in user's preferred unit. |
| FR-AN-02 | **Strength progression** per exercise: plot max weight, working volume, and estimated 1RM (`e1RM` via Epley formula for `reps <= 12`; clearly labeled as estimate). | P0 | Handles `BODYWEIGHT_REPS` and `TIME` exercises appropriately (reps/duration charts instead of `e1RM`). |
| FR-AN-03 | **Workout frequency & consistency**: sessions per week, completion vs. target, calendar heatmap, **separate daily workout streak (honoring planned rest days) & weekly workout-target streak**. | P0 | Uses user timezone's `local_date`. |
| FR-AN-04 | **Personal Records (PRs)**: automatic detection of `MAX_WEIGHT`, `ESTIMATED_1RM`, `MAX_REPS`, `MAX_VOLUME_SET`, and `MAX_DURATION` on workout completion, with full historical PR timeline. | P0 | Excludes `WARMUP` sets from PR calculations. |
| FR-AN-05 | **Muscle-group training distribution**: breakdown of completed working sets (primary 1.0x, secondary 0.5x weighting clearly explained) across muscle groups. | P1 | Helps users spot neglected muscle groups. |
| FR-AN-06 | **Weekly & monthly summary reports**: volume delta, workouts completed, calories burned, PRs broken, consistency %, and nutrition adherence (once Phase 7 lands). | P1 | Computed server-side for consistency across web and Android. |
| FR-AN-07 | Interactive chart controls: time range presets (`7D`, `30D`, `90D`, `6M`, `1Y`, `ALL`), hover tooltips, empty/sparse-data states, and responsive sizing. | P0 | Built with Recharts (see [TECHNOLOGY_STACK.md](TECHNOLOGY_STACK.md)). |

---

### Module E — Achievement & Gamification System

| ID | Requirement | Priority | Notes |
| :--- | :--- | :--- | :--- |
| FR-GM-01 | Catalog of data-driven achievements spanning categories: `STREAK`, `WORKOUTS`, `VOLUME`, `CALORIES`, `PR`, `CONSISTENCY`, `TRANSFORMATION`, `NUTRITION`. | P0 (Phase 6) | Seeded declaratively; extensible without schema changes. |
| FR-GM-02 | Support **Bronze, Silver, Gold, and Platinum** tiers with distinct visual emblem treatments (hexagonal/shield glowing cards on dark surface). | P0 (Phase 6) | Matches visual direction in [UI_UX_SPECIFICATION.md](UI_UX_SPECIFICATION.md). |
| FR-GM-03 | Show both **locked** (progress bar + remaining milestone) and **unlocked** (unlock date, tier glow, shareable detail view) achievements. | P0 (Phase 6) | Filterable by status, tier, and category. |
| FR-GM-04 | **Server-verified event evaluation**: achievements unlock strictly from persisted, valid domain events (e.g., completed workout, verified PR, logged weight goal)—never from client-submitted "unlock" calls. | P0 (Phase 6) | Backed by `domain_outbox_events` and unique `(user_id, achievement_id)`. |
| FR-GM-05 | **XP points & immutable ledger**: award XP for completed workouts, PRs, streak milestones, and achievement unlocks. Every grant writes an idempotent `xp_transactions` row. | P0 (Phase 6) | Prevents double-awarding on retries/edits. |
| FR-GM-06 | **User levels** derived from a documented progressive XP curve (e.g., quadratic curve so early levels feel fast and higher levels reward consistency). | P0 (Phase 6) | Formula centralized in backend `AchievementModule`. |
| FR-GM-07 | **Real-time unlock feedback**: in-app toast + optional celebratory modal/particle animation when an achievement unlocks or level increases (respects `prefers-reduced-motion`). | P1 (Phase 6) | Notification persisted in `notifications` table so Android also shows it. |
| FR-GM-08 | **Achievement collection on User Profile** with option to pin/feature up to 3–6 favorite badges. | P1 (Phase 6) | Stored via `user_achievements.is_featured`. |
| FR-GM-09 | Anti-abuse guardrails on event evaluation (e.g., minimum workout duration/sets to count toward streaks/calorie achievements, daily XP soft cap for spam workouts). | P1 (Phase 6) | Keeps badges meaningful without punishing real quick workouts (e.g., 10-min HIIT counts). |

#### Example Achievement Definitions (Initial Seed Set)
| Code | Title | Category | Tier | Target | XP |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `FIRST_WORKOUT` | First Rep | `WORKOUTS` | Bronze | 1 workout | 100 |
| `STREAK_7_DAYS` | 7-Day Spark | `STREAK` | Bronze | 7-day streak | 200 |
| `STREAK_30_DAYS` | Iron Consistency | `CONSISTENCY` | Gold | 30-day streak | 750 |
| `WORKOUTS_50` | Half-Century | `WORKOUTS` | Gold | 50 workouts | 800 |
| `CALORIES_10K` | 10K Burn Club | `CALORIES` | Silver | 10,000 kcal burned | 450 |
| `CALORIES_100K` | Furnace | `CALORIES` | Platinum | 100,000 kcal burned | 2,000 |
| `FIRST_PR` | Record Breaker | `PR` | Bronze | 1 personal record | 150 |
| `PR_25` | Limit Pusher | `PR` | Silver | 25 personal records | 500 |
| `GOAL_WEIGHT_REACHED` | Transformation | `TRANSFORMATION` | Platinum | Active weight goal met | 1,500 |

---

### Module F — Nutrition Management

| ID | Requirement | Priority | Notes |
| :--- | :--- | :--- | :--- |
| FR-NU-01 | Searchable food item catalog (global + user-created custom foods) with serving size and macros per 100g. | P0 (Phase 7) | Initially seeded with **~150 common foods (including Indian & vegetarian options)** with `region_tag`, `source`, `source_reference`, and `license_note`. |
| FR-NU-02 | Log food entries under `BREAKFAST`, `LUNCH`, `DINNER`, or `SNACK` by grams or servings; macros auto-calculate and are snapshotted onto `meal_entries`. | P0 (Phase 7) | Snapshots protect historical reports if a food item changes later. |
| FR-NU-03 | Daily nutritional targets (calories, protein, carbs, fat, water) auto-suggested from goal/TDEE with full manual override. | P0 (Phase 7) | Uses Mifflin-St Jeor equation; explicitly presented as estimate, not medical advice. |
| FR-NU-04 | Daily summary view showing consumed vs. remaining calories and macro rings/bars. | P0 (Phase 7) | Surfaces on both Nutrition page and Main Dashboard. |
| FR-NU-05 | Quick water intake logger (`+250 ml`, `+500 ml`, custom) with daily goal ring and undo last entry. | P0 (Phase 7) | Stored in `water_intake` with `local_date`. |
| FR-NU-06 | Meal history & "Copy yesterday's meal" / "Recent foods" shortcuts for low-friction logging. | P1 (Phase 7) | Highest-impact UX feature for retention in nutrition apps. |
| FR-NU-07 | Daily/weekly nutrition reports (average calories, protein consistency, hydration streak). | P1 (Phase 7) | Feeds Phase 7 nutrition achievements & Phase 8 AI context. |
| FR-NU-08 | **Indian food database** (curated regional dishes, household measures like *katori/roti/tbsp*, IFCT 2017 import). | P2 | Schema-ready now; data licensing & curation scheduled separately. |

---

### Module G — AI Fitness Assistant (Phase 8 — Future)

| ID | Requirement | Priority | Notes |
| :--- | :--- | :--- | :--- |
| FR-AI-01 | Conversational fitness assistant grounded in the user's actual workouts, goals, PRs, and nutrition summaries (with explicit user opt-in/consent). | P2 | Runs via isolated Python/FastAPI service. |
| FR-AI-02 | Personalized workout & progressive overload recommendations citing recent session history. | P2 | Read-only recommendations first; user confirms before applying to plan. |
| FR-AI-03 | Fitness knowledge Q&A backed by curated RAG corpus (exercise form, recovery, nutrition basics). | P2 | Start with PostgreSQL + `pgvector` before adding standalone vector DB. |
| FR-AI-04 | Progress pattern detection (e.g., plateau warnings, neglected muscle groups, recovery/volume spikes). | P2 | Deterministic rules/analytics first, ML only once data scale warrants it. |
| FR-AI-05 | Safety disclaimers (not medical/clinical advice, injury redirection to qualified professionals) and PII minimization before LLM API calls. | P2 | Mandatory gating requirement for Phase 8 launch. |

---

### Module H — Future Android Application (Phase 10 — Future)

| ID | Requirement | Priority | Notes |
| :--- | :--- | :--- | :--- |
| FR-ANR-01 | Feature parity for core daily flows: login, dashboard, active workout logging + rest timer, history, analytics summary, achievements, nutrition & water logging. | P2 | Reuses exact `/api/v1/**` REST contracts. |
| FR-ANR-02 | Offline-first active workout caching & background sync queue (Room DB + WorkManager) using client-generated UUID idempotency keys. | P2 | Enabled by Phase 3–4 API design choices. |
| FR-ANR-03 | Native push notifications (FCM) for rest timers, streak reminders, and achievement unlocks. | P2 | Reads/syncs same `notifications` table. |

---

## 2. Non-Functional Requirements (NFRs)

| Category | Requirement |
| :--- | :--- |
| **Performance** | Standard CRUD API p95 < 250 ms; dashboard/analytics p95 < 500 ms; initial web bundle code-split per route with LCP < 2.5 s on broadband/4G. |
| **Scalability** | Stateless backend API instances horizontally scalable behind a load balancer; indexed PostgreSQL queries; read-model summary table (`daily_user_stats`) avoids expensive full-history scans on dashboard load. |
| **Reliability & Integrity** | ACID transactions for workout completion and XP ledger writes; idempotent mutation endpoints for workouts/sets; database migrations versioned via Flyway; automated daily backups with tested restore path. |
| **Accessibility** | Target **WCAG 2.1 AA**: keyboard-navigable controls, focus indicators, ARIA labels on charts/timers, sufficient contrast for neon lime/purple accents on dark backgrounds, and `prefers-reduced-motion` support. |
| **Internationalization Readiness** | Store UTC timestamps + IANA timezone; store metric units internally; centralize UI copy so multi-language support can be added later without refactoring components. |
| **Security & Privacy** | Strict per-user data isolation, Argon2id password hashing, short-lived JWTs, rotating refresh tokens, TLS everywhere, OWASP Top 10 mitigations (detailed in [SECURITY_STRATEGY.md](SECURITY_STRATEGY.md)). |
| **Maintainability** | Modular monolith boundaries, OpenAPI 3.1 contract as single source of truth, ≥ 70% unit/integration test coverage on domain logic (auth, workout completion, PR calc, achievement evaluator, macro math). |

---

## 3. Discovery Findings: Missing Functionality & Edge Cases Identified

During discovery review, the following important product capabilities were **not explicitly listed** in the initial brief and are recommended for inclusion or explicit user sign-off:

1. **Streak & Rest-Day Policy *(Approved)*:** FitUs tracks **two streaks separately**—a **Daily Workout Streak** (bridging planned `is_rest_day` days from the active plan) and a **Weekly Workout-Target Consistency Streak** (comparing completed qualifying workouts against `weekly_workout_target` in the user's IANA timezone).
2. **Calorie Burn Estimation Transparency:** Without wearable data, strength-training calorie burn is inherently approximate (`MET × weight_kg × duration_hr`). *Recommendation:* Clearly label burned calories as *"Estimated"* in UI and never silently mix estimates with clinical precision.
3. **Editing / Deleting Completed Workouts *(Approved)*:** Recalculate affected statistics (`daily_user_stats`, cached totals) and `personal_records`, write before/after metadata to `audit_logs`, and **never silently revoke** previously earned achievements (historical achievement records are preserved).
4. **Warmup / Dropset / Failure Set Types & RPE:** Excluding warmups from working volume and PR calculations is essential for accurate strength analytics.
5. **Email Verification & Password Reset *(Approved)*:** Email verification is mandatory for production accounts, using **Mailpit** for local development.
6. **Health/Medical Disclaimer:** Both TDEE/macro recommendations and future AI responses must state they are informational, not medical advice.
7. **Admin / Content Curation Capability:** Someone needs to seed/update global exercises, achievement definitions, and verified foods (initially Flyway SQL seeds with documented source/license metadata; minimal `ADMIN` APIs later).
8. **Visual References *(Partially Confirmed)*:** The neon lime-green and electric-purple hexagonal achievement badge image is **confirmed** as the badge reference. The **two website design references remain pending** until their actual image files are supplied; no exact measurements have been fabricated from them. See [UI_UX_SPECIFICATION.md](UI_UX_SPECIFICATION.md).
