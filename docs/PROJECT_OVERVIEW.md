# FitUs — Project Overview

> **Phase Status:** Phase 1 Approved — Finalized Planning & System Architecture (No application code implemented; awaiting explicit approval for Phase 2)
> **Last Updated:** 2026-12-23

---

## 1. Executive Summary

**FitUs** is a personal fitness and wellness management ecosystem built around personalization, data-driven progress tracking, and meaningful gamification. Unlike single-purpose workout loggers, FitUs unifies workout planning, live session execution, strength and body analytics, verifiable achievements/XP, nutrition tracking, and a future AI fitness assistant under a single shared backend and database.

The **responsive web application** is the first delivery priority. Once the web platform and its REST APIs are stable, a **native Android application** and an **AI fitness assistant** will connect to the same core backend without re-architecting data models or business rules.

---

## 2. Vision & Core Philosophy

| Principle | What It Means for FitUs |
| :--- | :--- |
| **Personalized Fitness Experience** | Onboarding captures fitness goals, experience level, preferred units, timezone, and weekly cadence so dashboards, plans, and nutrition targets reflect each user's reality. |
| **Data-Driven Progress Tracking** | Every logged set, weight entry, meal, and water log feeds structured analytics (e1RM, volume, muscle-group balance, streaks, and PR history) using canonical units. |
| **Consistency Through Gamification** | Dark-mode neon lime-green and electric-purple hexagonal/shield achievement badges, tiers (Bronze → Platinum), XP, and levels reward verified actions—never spoofed clicks. |
| **Simple & Intuitive UX** | Fast, low-friction workflows—especially during an active gym session (rest timer, pre-filled previous weights, offline draft safety). |
| **Scalable & Maintainable Architecture** | Start as a clean **modular monolith** with strict module boundaries and a single PostgreSQL database. Split services only when real load or runtime needs justify it (e.g., Python AI sidecar in Phase 8). |
| **Pragmatic AI Integration** | Defer LLMs, RAG, and ML models until real historical user data exists and the core product delivers value without AI. |

---

## 3. Target Platform Ecosystem

1. **Web Application (Priority 1 — Phases 2–7):** Responsive SPA for desktop and mobile browsers. Primary focus for initial MVP and public validation.
2. **Shared Backend & Database (Priority 1 — Phases 3–8):** Versioned REST API (`/api/v1/**`) backed by PostgreSQL, owning all business rules, security, analytics, and gamification.
3. **AI Fitness Assistant (Priority 2 — Phase 8):** Isolated Python/FastAPI service integrated securely via backend service calls for workout recommendations, Q&A, and trend explanations.
4. **Android Mobile Application (Priority 3 — Phase 10):** Native Kotlin + Jetpack Compose client reusing the exact same REST APIs, accounts, workouts, nutrition logs, and achievements.

---

## 4. Target Audience & Key Personas

| Persona | Primary Need | Key Modules Used |
| :--- | :--- | :--- |
| **Beginner Lifter** | Clear structure, guided exercise library, simple onboarding, motivating early milestones. | Onboarding, Exercise Library, Workout Planner, Achievements |
| **Consistent Gym-Goer** | Fast active-workout logging, rest timers, progressive overload tracking, PR detection. | Active Workout, Analytics, Personal Records, Streaks |
| **Health & Nutrition Tracker** | Daily calorie/macro targets, quick meal logging, water intake, eventual Indian food support. | Nutrition Dashboard, Weight History, Daily Summary |
| **Data-Minded Enthusiast** | Weekly/monthly reports, muscle-group distribution, strength curves, transparent formulas. | Fitness Analytics, Export, Future AI Insights |

---

## 5. High-Level Scope Boundaries

### In Scope (Phases 2–7 Core Web Platform)
- Authentication, authorization, user profiles, preferences, fitness goals, and body weight tracking.
- Personalized dashboard with daily summary, active plan, streaks, and quick actions.
- Exercise library, custom exercises, workout routines/plans, weekly scheduling, live session logging, rest timer, and history.
- Strength/weight progression charts, volume & consistency metrics, muscle-group distribution, PR detection, and periodic reports.
- Event-driven achievement engine, Bronze/Silver/Gold/Platinum badges, XP ledger, levels, unlock animations, and profile showcase.
- Food logging, macro/calorie targets, meal history, water intake, and daily nutrition reports.

### Deferred to Later Phases (Explicitly Out of Initial MVP Scope)
- **Phase 9A (Mandatory Pre-Launch Gate):** Security audit, backup restore verification, and E2E testing completed **before** exposing real user data or selecting/launching production hosting.
- **Phase 8:** Conversational AI assistant, RAG knowledge base, LLM API integration, ML trend/recommendation models (isolated service; deferred until post-core stability).
- **Phase 9B:** Post-AI security, PII-leak, cost-cap, and optimization testing.
- **Phase 10:** Native Android application, push notifications via FCM, Health Connect integration.
- **Future Backlog (Post-Phase 10):** Expanded licensed Indian food database (beyond the initial ~150 seeded foods with Indian/vegetarian staples, e.g., IFCT 2017 evaluation), wearable sync (Wear OS/Garmin/Fitbit), social/friends leaderboards, coach accounts, iOS client, barcode scanning.

---

## 6. Success Criteria (North Star Metrics)

| Category | Metric | Initial Target (Post-Launch) |
| :--- | :--- | :--- |
| **Activation** | % of registered users completing onboarding and logging 1 workout | ≥ 50% |
| **Engagement** | Active workout logging completion rate (started → completed) | ≥ 80% |
| **Retention** | Users hitting a 7-day consistency milestone or logging ≥ 3 workouts/week | ≥ 35% of active cohort |
| **Reliability** | Core API availability & p95 latency for non-analytics endpoints | ≥ 99.5% / < 250 ms |
| **Data Integrity** | Duplicate XP or duplicate set creation rate on retried requests | 0% (idempotency enforced) |

---

## 7. Planning Documentation Index

All Phase 1 planning artifacts live in `docs/` and are intentionally cross-referenced to avoid duplication:

- [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) — Functional & non-functional requirements, priorities, and discovery gaps.
- [TECHNOLOGY_STACK.md](TECHNOLOGY_STACK.md) — Evaluation matrix, final stack recommendation, and tooling.
- [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) — Modular monolith design, diagrams, API conventions, and future Android/AI integration.
- [DATABASE_DESIGN.md](DATABASE_DESIGN.md) — Relational schema, ER diagram, normalization, indexing, and retention policies.
- [USER_WORKFLOWS.md](USER_WORKFLOWS.md) — End-to-end journeys, sequence/flow diagrams, validation, and error handling.
- [UI_UX_SPECIFICATION.md](UI_UX_SPECIFICATION.md) — Visual direction, design tokens, screen specs, responsive rules, and badge identity.
- [SECURITY_STRATEGY.md](SECURITY_STRATEGY.md) — Auth model, data isolation, OWASP controls, coding & testing standards.
- [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) — Phase dependencies, sequencing recommendations, and milestone risks.
