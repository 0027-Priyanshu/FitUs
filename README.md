# FitUs

**Your Fitness. Your Journey.**

FitUs is a full-stack personal fitness and wellness management platform built with a **React + TypeScript** frontend, a **Spring Boot 3.5 (Java 21)** modular-monolith backend, and **PostgreSQL 16** with **Flyway** migrations.

---

## Completed Modules (Through Phase 6)

- **Authentication & User Profiles (Phase 3)**
  - Account registration, email verification (Mailpit in local dev), password reset, JWT access tokens (in-memory), rotating HttpOnly refresh tokens with reuse detection, Argon2id password hashing.
  - Onboarding persistence, profile management (metric/imperial units, IANA timezone), weight history tracking (canonical `kg`), and fitness goals (single active goal per user).
- **Workout Management (Phase 4)**
  - Persistent exercise library: 12 muscle groups, 89 FitUs-authored system exercises, plus private custom exercises (create, edit, soft-archive).
  - Custom workout plans, starter template cloning, nested workout days, atomic exercise reordering, and recurring weekly scheduling with rest days.
  - Active workout session lifecycle (start, pause/resume excluding paused time, abandon, refresh recovery), idempotent set tracking (`WARMUP`, `WORKING`, `DROPSET`, `FAILURE`), timestamp-based rest timer, and zero-dependency **IndexedDB offline draft queue**.
  - Atomic workout completion (`WORKOUT_COMPLETED` outbox event) and paginated workout history with filters, detail modal, metadata editing, and audited soft deletion.
- **Fitness Progress & Analytics (Phase 5)**
  - Read-only analytics derived directly from real PostgreSQL records (zero redundant stats tables).
  - Body weight & goal progress, Epley estimated 1RM & personal records (`MAX_WEIGHT`, `EST_1RM`, `MAX_SESSION_VOLUME`), workout frequency/volume/duration trends, weighted muscle-group distribution (`PRIMARY=1.0`, `SECONDARY=0.5`), and informational insights with plateau indicators.
  - Live `AnalyticsPage` with shared period selector (`7D`, `30D`, `90D`, `1Y`, `ALL`) and live `DashboardPage` Recent Activity.
- **Gamification System (Phase 6)**
  - Immutable `xp_ledger` with per-event idempotency (`WORKOUT_BASE`, `WORKOUT_PLANNED_BONUS`, `WEEKLY_TARGET_BONUS`, `ACHIEVEMENT_REWARD`).
  - Quadratic level curve: `xpRequiredForLevel(L) = 100 * (L - 1)^2`.
  - Dual timezone-safe streaks: consecutive daily workout streak and independent ISO-week target consistency streak.
  - Transactional PostgreSQL outbox processor (`FOR UPDATE SKIP LOCKED`) evaluating 16 seeded achievements (Bronze, Silver, Gold, Platinum).
  - Live `AchievementsPage` (badge grid, filters, progress bars, paginated XP ledger) and `DashboardPage` level/streak/badge highlights.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, React Hook Form, Zod, Recharts, Lucide React, Framer Motion |
| **Backend** | Java 21 (bytecode target), Spring Boot 3.5.16, Gradle Kotlin DSL, Spring Security (JWT + Argon2id), Spring Data JPA / Hibernate, Springdoc OpenAPI, Flyway |
| **Database** | PostgreSQL 16 (`UUID` PKs, `TIMESTAMPTZ`, `pg_trgm`, `citext`) |
| **Local Email** | Mailpit (SMTP `1025`, UI `8025`) |

---

## Repository Structure

```text
FitUs/
├── backend/                  # Spring Boot modular monolith (Java 21 target)
│   ├── src/main/java/com/fitus/
│   │   ├── auth/             # Auth, JWT, refresh rotation, verification, reset
│   │   ├── user/             # User & UserXp
│   │   ├── profile/          # Profiles & weight history
│   │   ├── goal/             # Fitness goals
│   │   ├── exercise/         # Exercise library & muscle groups
│   │   ├── workout/          # Plans, schedules, sessions, sets & history
│   │   ├── analytics/        # Body, strength, PR, workout, muscle & insights
│   │   ├── gamification/     # XP ledger, levels, streaks, outbox, achievements
│   │   ├── security/         # Spring Security & CurrentUser
│   │   ├── config/           # App & CORS config
│   │   └── common/           # Outbox, audit logs, PageResponse, errors
│   └── src/main/resources/db/migration/
│       ├── V1__phase3_foundation.sql
│       ├── V2__phase4_workouts.sql
│       ├── V3__seed_exercise_library.sql
│       ├── V4__phase6_gamification.sql
│       └── V5__seed_achievements.sql
├── frontend/                 # React + TypeScript + Vite web app
│   └── src/
│       ├── pages/            # Dashboard, Workouts, Exercises, ActiveWorkout, Analytics, Achievements, Profile, Settings, Auth, Landing
│       ├── features/         # auth, workouts, analytics
│       ├── components/       # Reusable UI primitives & gamification badges
│       ├── services/         # apiClient, fitusApi, queryKeys, tokenStore
│       └── lib/              # utils, workoutDraftDb (IndexedDB)
└── infra/                    # Local database & compose setup
```

---

## Running Locally

### Prerequisites
- Java 21+ (Gradle compiles with Java 21 release target)
- Node.js 18+ and npm
- PostgreSQL 16 (configured locally at `127.0.0.1:5434`, database `fitus`, user `fitus`)
- Mailpit (`brew install mailpit`) for local email verification & password resets

### 1. Start Mailpit
```bash
mailpit
```
- SMTP: `localhost:1025`
- Web UI: `http://localhost:8025`

### 2. Start the Backend (Port `8085`)
```bash
backend/gradlew -p backend bootRun --args='--spring.profiles.active=local'
```
Flyway automatically applies migrations `V1`–`V5` on startup, and Hibernate validates the schema (`ddl-auto: validate`).

- API Base URL: `http://localhost:8085/api/v1`
- OpenAPI / Swagger UI: `http://localhost:8085/swagger-ui.html`

### 3. Start the Frontend (Port `5173`)
Ensure `frontend/.env.local` contains:
```env
VITE_API_BASE_URL=http://localhost:8085/api/v1
```
Then run:
```bash
npm --prefix frontend install
npm --prefix frontend run dev
```

---

## API Overview (`/api/v1`)

- **Auth:** `/auth/register`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`
- **User, Profile & Goals:** `/users/me`, `/profiles/me`, `/profiles/me/weight-history`, `/goals`
- **Exercises:** `/exercises/muscle-groups`, `/exercises`, `/exercises/{id}`
- **Workouts:** `/workout-plans`, `/workout-plans/{planId}/clone`, `/workout-plans/{planId}/days/{dayId}/exercises`, `/workout-plans/{planId}/days/{dayId}/schedule`, `/workouts/schedule`
- **Sessions & History:** `/workout-sessions`, `/workout-sessions/active`, `/workout-sessions/{id}`, `/workout-sessions/{id}/pause`, `/resume`, `/abandon`, `/sets/{setId}`, `/complete`
- **Analytics:** `/analytics/overview`, `/body`, `/strength/exercises`, `/strength/{exerciseId}`, `/personal-records`, `/workouts`, `/muscles`, `/insights`
- **Gamification:** `/gamification/summary`, `/achievements`, `/xp-ledger`

---

## Verification Commands

```bash
# Backend tests (74 passing)
backend/gradlew -p backend test --no-daemon

# Frontend checks
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
```

---

## Security Highlights

- Short-lived JWT access tokens kept in memory only (**never** in `localStorage`, `sessionStorage`, or `IndexedDB`).
- Rotating HttpOnly refresh tokens with family reuse detection.
- Argon2id password hashing and hashed single-use email/reset tokens.
- Ownership enforced server-side via `CurrentUser.requireUserId()` on every user-owned resource.
- RFC 7807 `ProblemDetail` error responses and append-only `audit_logs`.

---

## Roadmap (Upcoming)

- **Phase 7:** Nutrition Management (food logging, macro targets, hydration, Indian food database)
- **Phase 8:** AI Fitness Assistant (isolated Python service)
- **Phase 9:** Security hardening, backup strategy, full E2E QA & launch readiness
- **Future:** Android mobile client sharing the same `/api/v1` backend
