# FitUs — System Architecture

> **Related Docs:** [TECHNOLOGY_STACK.md](TECHNOLOGY_STACK.md) | [DATABASE_DESIGN.md](DATABASE_DESIGN.md) | [SECURITY_STRATEGY.md](SECURITY_STRATEGY.md)

---

## 1. Architectural Style Decision: Modular Monolith First

FitUs will be built as a **Modular Monolith** (single deployable Spring Boot application with strictly enforced internal module boundaries) backed by a single **PostgreSQL** database.

### Why NOT Microservices Initially?
| Factor | Modular Monolith *(Selected)* | Microservices *(Rejected for MVP)* |
| :--- | :--- | :--- |
| **Operational Overhead** | 1 service, 1 DB, 1 CI/CD deploy | Multiple repos/services, distributed tracing, network failures |
| **Data Consistency** | Local ACID transactions across workout → PR → outbox | Distributed sagas / eventual consistency bugs |
| **Development Velocity** | High — easy refactoring & end-to-end debugging | Slow — serialization, contract testing, local orchestration |
| **Evolution Path** | Clean module interfaces make extracting a module later straightforward | Premature boundaries are expensive to redraw |

The **only** planned separate runtime service is the **Phase 8 Python/FastAPI AI Service**, extracted because Python's AI/ML ecosystem provides a decisive advantage that Java does not.

---

## 2. Overall System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        WEB["Web Application (React + TypeScript + Vite)"]
        ANDROID["Future Android App (Kotlin + Jetpack Compose - Phase 10)"]
    end

    subgraph Edge["Edge & Transport"]
        TLS["CDN / HTTPS Load Balancer / Rate Limiter"]
    end

    subgraph Backend["FitUs Backend (Java 21 + Spring Boot Modular Monolith)"]
        API["REST API Layer (/api/v1/** + OpenAPI 3.1 + Security Filters)"]

        subgraph Modules["Logical Application Modules"]
            M_AUTH["Auth Module"]
            M_PROFILE["User Profile & Goals Module"]
            M_EXERCISE["Exercise Module"]
            M_WORKOUT["Workout Module"]
            M_ANALYTICS["Analytics Module"]
            M_ACHIEVE["Achievement & XP Module"]
            M_NUTRITION["Nutrition Module"]
            M_NOTIFY["Notification Module"]
            M_AI["AI Integration Module (Facade - Phase 8)"]
        end

        OUTBOX["In-Process Domain Events + Outbox Processor"]
    end

    subgraph Data["Data Layer"]
        PG["PostgreSQL (Core Schema + Outbox + Read-Model Stats)"]
        PGVEC["pgvector Extension (Phase 8 Only)"]
    end

    subgraph FutureAI["Future AI Service (Phase 8)"]
        AI_SVC["Python + FastAPI AI Service"]
        LLM["External LLM Provider API"]
    end

    WEB -->|"HTTPS JSON (REST + HttpOnly Refresh Cookie)"| TLS
    ANDROID -->|"HTTPS JSON (REST + Bearer JWT)"| TLS
    TLS --> API

    API --> M_AUTH
    API --> M_PROFILE
    API --> M_EXERCISE
    API --> M_WORKOUT
    API --> M_ANALYTICS
    API --> M_NUTRITION
    API --> M_NOTIFY
    API --> M_AI

    M_WORKOUT -->|"Transactional Outbox"| OUTBOX
    M_PROFILE -->|"Weight Goal Event"| OUTBOX
    M_NUTRITION -->|"Daily Nutrition Event"| OUTBOX
    OUTBOX --> M_ANALYTICS
    OUTBOX --> M_ACHIEVE
    M_ACHIEVE --> M_NOTIFY

    M_AUTH --> PG
    M_PROFILE --> PG
    M_EXERCISE --> PG
    M_WORKOUT --> PG
    M_ANALYTICS --> PG
    M_ACHIEVE --> PG
    M_NUTRITION --> PG
    M_NOTIFY --> PG

    M_AI <-->|"Internal Service Auth (HMAC / Scoped Token)"| AI_SVC
    AI_SVC --> LLM
    AI_SVC --> PGVEC
```

---

## 3. Proposed Repository Structure (Planned for Phase 2+)

A clean monorepo keeps contracts, documentation, and local dev unified without tangling runtime builds:

```text
FitUs/
├── docs/                        # Phase 1 planning & architecture docs (this folder)
├── backend/                     # Spring Boot modular monolith (Gradle Kotlin DSL; Java 21 app code)
│   ├── build.gradle.kts
│   ├── settings.gradle.kts
│   └── src/main/java/com/fitus/
│       ├── common/              # Shared error types, pagination, clock, security context
│       ├── auth/                # Auth & session management module
│       ├── profile/             # User profile, goals, weight history, settings
│       ├── exercise/            # Muscle groups & exercise library
│       ├── workout/             # Plans, schedules, sessions, sets
│       ├── analytics/           # PRs, progression queries, daily stats, reports
│       ├── achievement/         # Badges, criteria evaluators, XP ledger, levels
│       ├── nutrition/           # Foods, meals, entries, water intake, TDEE math
│       ├── notification/        # In-app notifications (FCM adapter hook for Phase 10)
│       └── ai/                  # Future AI facade & consent guard (Phase 8 stub only)
├── frontend/                    # React + TypeScript + Vite web app
│   └── src/
│       ├── app/                 # Router, providers, layouts, theme bootstrap
│       ├── api/                 # OpenAPI-generated types, Axios/fetch client, query keys
│       ├── components/          # Shared UI primitives & layout components
│       ├── features/            # Feature slices mirroring backend modules
│       └── lib/                 # Unit conversion, date/timezone helpers, formulas
├── infra/                       # Docker Compose (Postgres, Mailpit), CI helpers
├── ai-service/                  # (Phase 8 only - do not create earlier)
└── android/                     # (Phase 10 only - do not create earlier)
```

---

## 4. Module Responsibilities & Boundaries

**Golden Rule:** Modules communicate *only* through well-defined public Java interfaces (facades/services) or domain events—never by directly injecting another module's JPA repository or writing to another module's tables. Boundaries will be enforced automatically using **Spring Modulith** (or **ArchUnit**) tests in CI.

| Module | Core Responsibility | Key Owned Tables | Communicates With |
| :--- | :--- | :--- | :--- |
| **Auth** | Registration, login, Argon2id verification, JWT issuing, refresh token rotation/reuse detection, password reset, email verification, `ADMIN`/`USER` roles. | `users`, `refresh_tokens`, `audit_logs` | Emits `UserRegisteredEvent` to Profile & Achievement. |
| **User Profile & Goals** | Personal profile, biometrics, unit/theme/timezone preferences, active fitness goals, body weight history, data export/deletion orchestration. | `user_profiles`, `fitness_goals`, `weight_history` | Emits `WeightLoggedEvent` & `GoalUpdatedEvent`. Exposes read facade to Nutrition/Analytics/Workout. |
| **Exercise** | Global & custom exercise catalog, muscle-group taxonomy, filtering, search, MET values. | `muscle_groups`, `exercises`, `exercise_muscle_groups` | Read by Workout & Analytics via facade. |
| **Workout** | Workout plans, weekly scheduling, active session lifecycle, idempotent set logging, completion summary calculation. | `workout_plans`, `workout_days`, `workout_exercises`, `workout_sessions`, `workout_sets` | Reads Exercise & Profile; writes `WorkoutCompletedEvent` to Outbox in same DB transaction. |
| **Analytics** | Personal record detection, strength curves (`e1RM`), muscle-group distribution, weekly/monthly reports, `daily_user_stats` read-model updates, and recalculation on edited/deleted completed workouts. | `personal_records`, `daily_user_stats` | Consumes workout/weight/nutrition events; emits `PersonalRecordAchievedEvent`. |
| **Achievement** | Badge definitions, progress evaluation engine, immutable XP ledger, level calculation, **separate daily & weekly streak updates (honoring planned rest days)**, featured badges; never silently revokes earned badges. | `achievements`, `user_achievements`, `user_xp`, `xp_transactions` | Consumes domain events; emits `AchievementUnlockedEvent` & `LevelUpEvent`. |
| **Nutrition** | Food search, custom foods, meal logging with macro snapshots, TDEE/macro target suggestions, water intake, daily nutrition summaries. | `food_items`, `meals`, `meal_entries`, `water_intake` | Reads Profile/Goals; emits `NutritionLoggedEvent` / `WaterLoggedEvent`. |
| **Notification** | Persist and deliver in-app notifications (unread count, mark read, dismiss); defines adapter interface for future Web Push / Android FCM. | `notifications` | Consumes Achievement, PR, and Streak events. |
| **AI Integration (Phase 8)** | Consent gate, rate limiting, PII stripping, context builder (calls read facades), HTTP client to Python FastAPI AI service. | Deferred (`ai_conversations`, etc. in Phase 8) | Read-only access to Profile, Workout, Analytics, Nutrition facades. |

---

## 5. Inter-Module Communication & Transactional Outbox Pattern

For critical chains like **Workout Completion → PR Detection → Daily Stats → Achievement Evaluation → XP Award → Notification**, FitUs uses a **lightweight PostgreSQL Transactional Outbox**:

1. User triggers `POST /api/v1/workout-sessions/{id}/complete`.
2. Inside **one ACID database transaction**, the Workout module marks the session `COMPLETED`, persists calculated duration/volume/estimated calories, and inserts a `WORKOUT_COMPLETED` row into `domain_outbox_events`.
3. The HTTP response returns immediately with workout summary data (plus fast-path PR info if desired).
4. A scheduled Spring worker (polling every few seconds, or triggered immediately post-commit via `ApplicationEventListener(AFTER_COMMIT)`) claims pending outbox rows safely using `SELECT ... FOR UPDATE SKIP LOCKED`, invokes handlers (Analytics, Achievement, Notification), and marks the row `PROCESSED`.
5. Every downstream handler is **idempotent** (unique `idempotency_key` on `xp_transactions`, unique `(user_id, achievement_id)` on `user_achievements`).

**Benefits:**
- Zero dropped achievements or XP even if the server crashes mid-request.
- Zero duplicate XP on network retries.
- **No Kafka or RabbitMQ** operational burden without a demonstrated scaling requirement.
- Fast API response times during workout completion.

### Completed Workout Edits & Recalculation Events
When a user edits or deletes a previously completed workout, the `Workout` module writes an `audit_logs` entry (capturing changed fields) and emits a `WORKOUT_REVISED` or `WORKOUT_DELETED` outbox event. The `Analytics` module deterministically recalculates affected `daily_user_stats` and `personal_records`, while the `Achievement` module **never silently revokes** previously unlocked badges (preserving historical `user_achievements` records).

---

## 6. API Design & Client Interaction Conventions

- **Base Path & Versioning:** `/api/v1/...` (e.g., `/api/v1/auth/login`, `/api/v1/workouts/sessions`). Maintain strict backward compatibility on `/api/v1/**` (additive optional fields only; breaking changes require `/api/v2/`) to protect future Android clients.
- **Data Format:** JSON, camelCase field names, ISO-8601 UTC timestamps (`2026-12-23T17:20:00Z`), ISO dates (`YYYY-MM-DD`) for `local_date`, canonical metric units (`kg`, `cm`, `kcal`, `ml`).
- **Standard Error Envelope (RFC 7807 `ProblemDetail`):**
  ```json
  {
    "type": "https://api.fitus.app/errors/validation-error",
    "title": "Validation Failed",
    "status": 400,
    "detail": "One or more fields are invalid.",
    "instance": "/api/v1/workout-sessions/abc/sets",
    "traceId": "req_9f2a1c",
    "errors": [
      { "field": "reps", "message": "must be greater than 0" }
    ]
  }
  ```
- **Pagination & Filtering:** Consistent `page`, `size`, `sort` query parameters returning `{ items, page, size, totalItems, totalPages }` (or cursor pagination later for very large logs).
- **Idempotency for Offline/Mobile Safety:** Client-generated UUIDs accepted on `POST /api/v1/workout-sessions` and `PUT /api/v1/workout-sessions/{sessionId}/sets/{setId}` so web draft recovery and Android offline sync never create duplicates.
- **Contract-First Sync:** Backend exposes `/v3/api-docs` (disabled or auth-protected in prod if desired, always available in CI) to generate TypeScript types (`frontend`) and Kotlin models (`android`).

---

## 7. Authentication & Dual-Client Session Flow

Both Web and future Android clients use the same Auth endpoints with client-appropriate token storage:

- **Web Browser:** Short-lived JWT Access Token (15 min) held **in memory** (never `localStorage`) + Rotating Refresh Token (7–30 days) stored in an `HttpOnly; Secure; SameSite=Lax` cookie scoped to `/api/v1/auth`.
- **Android (Phase 10):** Same short-lived JWT Access Token in memory + Rotating Refresh Token returned in response body (opted in via `X-Client-Type: mobile` header) and stored inside **Android EncryptedSharedPreferences / Keystore**.

See [SECURITY_STRATEGY.md](SECURITY_STRATEGY.md) for CSRF, rotation reuse detection, and token revocation details.

---

## 8. How Future Android & AI Services Plug In Without Rework

### Future Android App (Phase 10)
- Consumes identical `/api/v1/**` REST endpoints—no separate mobile backend needed.
- Uses existing `local_date` + IANA `timezone` fields, so server-computed streaks and daily nutrition summaries match the web app identically.
- Uses client-generated UUIDs on workout sessions/sets for reliable Room DB → WorkManager offline sync.
- Reads the same `notifications` table while adding an optional `device_tokens` table + FCM push sender inside `NotificationModule`.

### Future AI Service (Phase 8)
- Runs as an independent **Python + FastAPI** container inside the private network (never exposed directly to browsers or mobile clients).
- Frontend/Android call Spring Boot (`POST /api/v1/ai/chat`, `GET /api/v1/ai/insights`).
- Spring Boot verifies JWT, checks user AI consent flag, enforces per-user rate limits, assembles minimized fitness context (no email/password/name sent to LLM), and forwards the request to FastAPI signed with an internal service token.
- FastAPI returns structured responses/recommendations; Spring Boot validates any suggested workout changes and requires explicit user confirmation before writing to `workout_plans`.
- RAG knowledge embeddings live in PostgreSQL via `pgvector` inside the same managed DB instance until traffic demands a dedicated vector DB.

---

## 9. Deployment & Environment Topology

Development stays **local initially**; specific cloud/hosting vendor selection is **deferred until launch planning** (after Phase 9A readiness).

| Environment | Purpose | Setup / Status |
| :--- | :--- | :--- |
| **Local Dev** *(Initial Target)* | Feature development & testing | Docker Compose (`postgres`, `mailpit` for local email verification), local Vite + Spring Boot (Gradle Kotlin DSL) |
| **CI Pipeline** | Automated quality gates | GitHub Actions running Gradle + Testcontainers, ESLint, `tsc`, Vitest, Playwright |
| **Staging** *(Pre-Launch)* | Pre-release QA, Phase 9A gate & Android testing | Environment matching production categories (provider TBD at launch planning) |
| **Production** *(Post-Phase 9A)* | Live users (mandatory email verification enforced) | Static web CDN + containerized Spring Boot + managed PostgreSQL with backups & PITR (provider TBD at launch planning) |
