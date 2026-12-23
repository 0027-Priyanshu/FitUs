# FitUs — Development Roadmap & Phase Dependencies

> **Related Docs:** [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) | [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) | [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)

---

## 1. Phase Dependency Graph

```mermaid
flowchart LR
    P1["Phase 1: Planning & Architecture"] --> P2["Phase 2: UI/UX & Design System"]
    P1 --> P3["Phase 3: Auth & User Profiles"]
    P2 --> P3
    P3 --> P4["Phase 4: Workout Management"]
    P4 --> P5["Phase 5: Analytics & Progress"]
    P4 --> P6["Phase 6: Achievements, XP & Gamification"]
    P5 --> P6
    P3 --> P7["Phase 7: Nutrition Management"]
    P6 --> P9A["Phase 9A: Mandatory Security, Backup & E2E Gate"]
    P7 --> P9A
    P9A --> LAUNCH["Public Core Launch (Real User Data Allowed)"]
    LAUNCH --> P8["Phase 8: AI Fitness Assistant (Isolated)"]
    P8 --> P9B["Phase 9B: AI Safety, Load & Optimization Gate"]
    P9A --> P10["Phase 10: Android Application"]
    P9B -. "Optional AI endpoints" .-> P10
```

---

## 2. Detailed Phase Breakdown

| Phase | Scope & Key Deliverables | Hard Prerequisites | Exit Gate / Definition of Done |
| :--- | :--- | :--- | :--- |
| **Phase 1: Project Planning & Architecture** *(Current)* | All 9 `docs/*.md` deliverables, Mermaid diagrams, stack evaluation, schema & security design, open questions list. | None | User reviews & signs off on architecture, stack, visual references, and open decisions. |
| **Phase 2: UI/UX & Website Design** | Confirm the 2 pending website design references (badge reference confirmed), calibrate design tokens, scaffold repo (`backend/` with **Gradle Kotlin DSL + Java 21**, `frontend/`, `infra/` local Docker Compose with Postgres + Mailpit, CI baseline), build core reusable UI library (including hexagonal `AchievementBadge` component), static clickable app shell & responsive navigation with mock data. | Phase 1 + 2 pending website references | Responsive dark/light theme system working, key screens navigable with realistic mock states, WCAG contrast verified on lime/purple tokens, CI lint/build green. |
| **Phase 3: Auth & User Profiles** | Flyway incremental migration (only auth/profile/outbox/audit tables: `users`, `refresh_tokens`, `email_verification_tokens`, `password_reset_tokens`, `user_profiles`, `fitness_goals`, `weight_history`, `user_xp`, `domain_outbox_events`, `audit_logs`). Spring Security + Argon2id + JWT/rotation + **mandatory prod email verification (Mailpit locally)** + RFC 7807 errors. OpenAPI → `openapi-typescript`. Landing/Login/Register/Onboarding/Profile/Settings wired end-to-end. | Phase 1, Phase 2 shell | Register → Verify Email → Onboard → Refresh → Logout → Logout-All verified with Testcontainers + IDOR tests. `timezone` & `unit_system` active. |
| **Phase 4: Workout Management** | Incremental migration (`muscle_groups`, `exercises` with **~80–120 original/licensed seed exercises**, `exercise_muscle_groups`, `workout_plans`, `workout_days`, `workout_exercises`, `workout_sessions`, `workout_sets`). Planner, Exercise Library, custom exercises, Active Workout (offline draft + timestamp rest timer + client UUID idempotency), History, audited edit/delete flow for completed workouts. Outbox emits `WORKOUT_COMPLETED` / `WORKOUT_REVISED`. | Phase 3 | Complete end-to-end workout flow resilient to page refresh & flaky network; completed workout edits emit audit logs + recalc events; deletes do not break history. |
| **Phase 5: Fitness Progress & Analytics** | Incremental migration (`personal_records`, `daily_user_stats` read-model builder). Weight progression, `e1RM` strength curves, **separate daily & weekly streak math (honoring planned rest days)**, muscle-group distribution, weekly/monthly reports. Interactive Recharts Analytics screen + upgraded Dashboard widgets. | Phase 4 | PR detection excludes warmups; edits to completed workouts recalculate PRs/stats cleanly; analytics accurate across units and timezones. |
| **Phase 6: Achievements, XP & Gamification** | Incremental migration (`achievements`, `user_achievements`, `xp_transactions`, `notifications`). Outbox worker evaluators, anti-abuse guards, level curve, **separate daily & weekly streak displays**, Profile featured shelf, glowing hexagonal unlock toast/modal animations (reduced-motion safe). | Phase 4 + Phase 5 (uses PRs & streaks) | Backfill-safe evaluation; duplicate event replay produces zero duplicate XP; previously earned badges are never silently revoked. |
| **Phase 7: Nutrition Management** | Incremental migration (`food_items` with **~150 common seeded foods including Indian & vegetarian options + source/licensing metadata**, `meals`, `meal_entries` macro snapshots, `water_intake`). TDEE/macro targets, Nutrition dashboard, Recent/Copy Yesterday shortcuts, daily/weekly reports, Nutrition achievements via existing Outbox. | Phase 3 (goals) + Phase 6 (optional nutrition badges) | Fast search, server-side macro calculations, daily summary reflects on Main Dashboard immediately; seed provenance recorded. |
| **Phase 9A: Mandatory Pre-Launch Security, Backup & E2E Gate** | **Mandatory gate before exposing real user data or selecting/launching production hosting.** Full Playwright E2E suite, OWASP security audit & dependency scan, IDOR verification, email verification enforcement check, load test (analytics & active workout endpoints), DB `EXPLAIN ANALYZE` tuning, backup/PITR restore drill, error tracking/monitoring, launch hosting selection. | Core Web Phases 3–7 | **Hard blocker for public launch.** Zero high/critical vulnerabilities, p95 latency targets met, backup restore verified, production hosting finalized. |
| **Phase 8: AI Fitness Assistant** | Isolated Python/FastAPI service (`ai-service/`), PostgreSQL `pgvector` RAG corpus, Spring Boot `ai` facade with consent gate/rate limits/PII stripping, conversational assistant, progression insights, safety disclaimers. **Do not create AI service or tables before this phase.** | Phases 4–7 stable *(post-Phase 9A recommended)* | Verified citations to user's actual workouts/nutrition; user confirmation required before mutating plans; cost & rate limits enforced. |
| **Phase 9B: Post-AI Security & Optimization Gate** | Prompt-injection review, PII-leak audit on LLM payloads, rate/budget cap verification, updated E2E & load tests covering AI endpoints. | Phase 8 | Zero PII leakage in AI requests; cost guardrails verified before opening AI features to all users. |
| **Phase 10: Android Application** | Native Kotlin + Jetpack Compose app reusing backward-compatible `/api/v1/**`, EncryptedSharedPreferences auth (`X-Client-Type: mobile`), Room DB + WorkManager offline sync queue, native rest timer foreground notification, FCM push adapter in `NotificationModule`. | Stable Phase 9A API (`/api/v1/` backward-compatible) | Feature parity for daily gym/nutrition flows, reliable offline workout logging, zero web API regressions. |

---

## 3. Recommended Sequencing Refinements (Avoiding Architectural Rework)

Pulling these lightweight foundations **earlier** prevents painful rewrites later:

1. **Pull Foundation Primitives into Phase 3:**
   - Include `timezone`, `preferred_unit_system`, `domain_outbox_events`, `audit_logs`, OpenAPI-to-TS generation, and RFC 7807 error handling in **Phase 3**—do not postpone them to Phase 6 or 9.
2. **Pull Client-Generated UUIDs & Idempotency into Phase 4:**
   - Designing `workout_sessions` and `workout_sets` with client-generated UUIDs in Phase 4 saves a major schema/API rewrite when building Android offline sync in Phase 10.
3. **Pull Basic `daily_user_stats` & `local_date` Logic into Phase 4–5:**
   - Computing `local_date` in the user's timezone on every log from day one guarantees Phase 5 analytics, Phase 6 streaks, and Phase 7 nutrition summaries always agree.
4. **Emit Domain Events in Phase 4 (Before Phase 6 Exists):**
   - Have Phase 4 write `WORKOUT_COMPLETED` events to `domain_outbox_events` (even while only Analytics listens in Phase 5). When Phase 6 lands, the Achievement module simply subscribes—zero refactoring inside `WorkoutModule`.
5. **Mandatory Phase 9A Gate Before Real User Data:**
   - **Approved:** No real user data is exposed publicly until **Phase 9A** (security, backup restore, and E2E testing) passes. Production hosting vendor selection happens during launch planning rather than prematurely.
6. **Incremental Database & Zero Broker Bloat:**
   - Only create Flyway migrations for tables needed in the current phase. Do **not** introduce Kafka or RabbitMQ unless real measured scale demands it.
7. **Parallelization Opportunity (Solo vs. Small Team):**
   - Once Phase 3 APIs are stable, **Phase 7 (Nutrition)** has minimal coupling to Phases 4–6 and can be built in parallel with Phase 5/6 if multiple developers work on FitUs.

---

## 4. Technical Risks & Mitigation Matrix

| Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- |
| **Missing 2 website design references cause Phase 2 rework** | Medium | Medium | Collect the 2 pending website design reference images before locking exact UI tokens/layouts in Phase 2 (badge reference is already confirmed). |
| **Timezone / DST bugs breaking streaks & daily totals** | High (if ignored) | High | Store UTC `TIMESTAMPTZ` + explicit `local_date` computed from user's IANA timezone; test DST transitions with fixed `Clock`. |
| **Neon lime accent fails contrast/readability** | Medium | Medium | Pair solid lime buttons strictly with dark text (`#0B0D12`); verify WCAG AA on all states during Phase 2. |
| **Duplicate XP / lost achievements on retries** | Medium | High | Transactional outbox (`SKIP LOCKED`) + unique `idempotency_key` ledger + unique `(user_id, achievement_id)`. |
| **Slow analytics queries as workout history grows** | Medium | Medium | Covering/partial indexes + `daily_user_stats` read-model; benchmark with synthetic 100k-set dataset in Phase 9. |
| **Inaccurate/unlicensed exercise or Indian food data** | Medium | Medium | Source public-domain/properly licensed datasets (e.g., IFCT 2017 for Indian food later) or build curated original seed catalog. |
| **Gym Wi-Fi drops during active workout** | High | High | Local IndexedDB draft + client UUID idempotency + retry queue in Phase 4 (Room + WorkManager in Phase 10). |
| **Premature AI complexity inflating cost & delay** | Medium | High | Strictly isolate & defer Phase 8; add rate limits, PII stripping, and budget caps before enabling LLM APIs. |
| **Spring Boot RAM cost on minimal free tiers** | Low–Medium | Low | Right-size small container (512 MB–1 GB RAM) with JVM `-XX:MaxRAMPercentage=75.0` flags; monitor footprint early. |

---

## 5. Post-Phase-10 Future Opportunities (Parking Lot)

Keep out of Phases 1–10 unless explicitly reprioritized:
- Curated **Indian food database** with regional dishes & household servings (*katori*, *roti*, *bowl*, *tbsp*).
- **Health Connect** / Wear OS / Garmin / Fitbit sync (replaces formula-estimated calorie burn with measured data).
- **Progress photos** (private encrypted object storage like S3/R2, signed URLs).
- **Social features** (friends, accountability groups, shared workout templates, optional opt-in leaderboards).
- **Coach / Trainer workspace** (multi-client plan assignment).
- **Barcode scanning** (Phase 10+ camera integration).
- **iOS client** (evaluate SwiftUI vs. Kotlin Multiplatform if demand warrants).
