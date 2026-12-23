# FitUs — Technology Stack Evaluation & Recommendation

> **Related Docs:** [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) | [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md)

Evaluation principle: **Choose boring, proven, maintainable technologies that fit the team's goals—do not introduce extra languages or infrastructure until they deliver concrete value.**

---

## 1. Frontend Evaluation (Web Application)

| Layer | Recommended Choice | Alternatives Evaluated | Rationale |
| :--- | :--- | :--- | :--- |
| **Core Framework** | **React + TypeScript + Vite** | Next.js, Vue 3, Angular | FitUs is an authenticated app-heavy dashboard, not a content-heavy SEO publication. Vite + React SPA gives faster local builds, simpler deployment (static CDN), zero server-component complexity, and full TypeScript safety. *(Landing page SEO note below.)* |
| **Styling & Design System** | **Tailwind CSS** + CSS Custom Properties (design tokens) | Styled Components, MUI, Chakra UI | Utility-first Tailwind pairs cleanly with custom dark/neon color tokens, avoids runtime CSS-in-JS overhead, and makes responsive layouts fast to build consistently. |
| **Accessible UI Primitives** | **Radix UI (headless) / shadcn-style local components** | Material UI, Ant Design | Gives accessible dialogs, dropdowns, tabs, tooltips, and popovers without fighting heavy opinionated component themes—critical for the custom FitUs visual identity. |
| **Routing** | **React Router** | TanStack Router | Standard, mature, easy nested layouts (public vs. auth shell vs. active workout shell), route-based code splitting. |
| **Server State & Caching** | **TanStack Query (React Query)** | Redux Toolkit + RTK Query, raw `useEffect` | Purpose-built for REST caching, stale-while-revalidate, retry logic, pagination, and optimistic updates (e.g., logging a set in active workout). |
| **Client UI State** | **Zustand** (minimal scope) | Redux Toolkit, React Context only | Lightweight store strictly for ephemeral UI/client state: active workout draft + timer timestamps, sidebar toggle, unit display toggle. Never duplicates TanStack Query server cache. |
| **Forms & Validation** | **React Hook Form + Zod** | Formik + Yup, manual state | Minimal re-renders on complex workout/nutrition forms; Zod schemas mirror backend DTO validation cleanly. |
| **Charting** | **Recharts** | Chart.js, ECharts, Visx | Declarative React components, responsive containers, good interactivity for line/bar/area/radar/pie charts, moderate bundle size. Easy upgrade path to ECharts only if dense heatmaps or WebGL charts are ever needed. |
| **Icons** | **Lucide React** | Heroicons, Font Awesome | Crisp stroke icons that match modern dark fitness UIs and tree-shake individually. |
| **Motion & Gamification FX** | **Framer Motion** (lazy-loaded on achievement/onboarding views) | Pure CSS transitions, Lottie | Ideal for hexagonal badge unlock reveals, progress fills, and subtle particle pulses while respecting `prefers-reduced-motion`. |
| **Offline Draft Storage** | **Browser `IndexedDB` (via lightweight wrapper e.g. `idb-keyval`) or `localStorage`** | Full PWA sync engine (Workbox) in MVP | Saves active workout drafts locally so gym Wi-Fi drops never lose logged sets. Keep full PWA offline sync optional for later. |
| **API Client Typing** | **OpenAPI-generated TypeScript types** (`openapi-typescript`) | Hand-written duplicate DTO interfaces | Eliminates drift between Java backend DTOs and TypeScript frontend contracts. |

> **SEO Note on Landing Page:** If strong organic search marketing for the public landing page becomes critical later, either pre-render static marketing routes at build time or host the marketing site separately (e.g., Astro/static HTML), while keeping the core FitUs app as a fast Vite SPA. Do not force Next.js SSR complexity onto the entire app on Day 1.

---

## 2. Backend Evaluation (Primary REST API)

| Criterion | **Java 21 LTS + Spring Boot 3.x** *(Recommended)* | **Python + FastAPI** | **Node.js + NestJS** |
| :--- | :--- | :--- | :--- |
| **Alignment with Preference** | Matches initial preference directly | Second language only if AI-first | Good TypeScript sharing |
| **Type Safety & Refactoring** | Excellent (strict static typing, mature compiler) | Good (Pydantic/type hints, runtime-checked) | Good (TypeScript compile-time only) |
| **Ecosystem for Auth, ORM, Migrations** | Best-in-class (Spring Security, Spring Data JPA, Flyway, Bean Validation) | Good (SQLAlchemy, Alembic, custom auth wiring) | Strong (Passport, Prisma/TypeORM) |
| **Modular Monolith Support** | Outstanding (`Spring Modulith` + ArchUnit) | Manual folder conventions | Good (NestJS modules) |
| **Analytics & Heavy Query Performance** | High throughput JVM, easy native SQL / jOOQ alongside JPA | Async I/O strong; CPU-bound tasks need workers | Good I/O; single-threaded event loop caution for heavy CPU |
| **AI/ML Library Native Support** | Weak (HTTP integration only) | **Best-in-class** | Weak (HTTP integration only) |
| **Memory Footprint & Cold Start** | Higher baseline RAM (~250–512 MB JVM) | Low (~50–120 MB) | Moderate (~80–200 MB) |
| **Operational Complexity** | Low–Moderate (mature Actuator, Micrometer, OpenAPI) | Low | Low–Moderate |

### Verdict: **Java 21 LTS + Spring Boot 3.x**
- **Pros:** Strongest enterprise-grade structure for relational domain logic, transactions, security, idempotency, and event-driven gamification; Spring Modulith cleanly enforces module boundaries without microservices overhead; seamless OpenAPI generation for both React and Kotlin Android clients.
- **Trade-offs:** Slightly higher hosting memory than Node/Python and more verbose DTO/entity boilerplate (mitigated cleanly with Java `record` DTOs, Lombok or MapStruct).
- **Build Tool:** **Gradle with Kotlin DSL** (`build.gradle.kts`, `settings.gradle.kts`). **All backend application code and tests remain strictly Java 21 LTS**—no Kotlin in backend application logic.

---

## 3. Database Evaluation

| Criterion | **PostgreSQL (16+ / 17)** *(Recommended)* | **MySQL (8.x)** |
| :--- | :--- | :--- |
| **Relational Integrity & Constraints** | Strict SQL compliance, partial unique indexes, `CHECK` constraints, `EXCLUDE` constraints | Strong, lacks partial indexes (critical for active-goal & current-PR uniqueness!) |
| **Analytics Queries** | Superior CTEs, window functions (streaks, moving averages, rank/lag/lead), `FILTER (WHERE ...)` aggregates | Good in 8.x, slightly weaker optimizer on complex analytical queries |
| **Flexible Semi-Structured Data** | Native `JSONB` with GIN indexing (ideal for notification payloads, outbox events, audit metadata) | `JSON` supported, less ergonomic indexing |
| **Case-Insensitive Unique Email** | Native `CITEXT` or expression index `LOWER(email)` | Collation-dependent defaults can surprise developers |
| **Future AI / Vector Search** | **`pgvector` extension** lets Phase 8 RAG start inside existing DB with zero extra infrastructure | No comparable mainstream built-in vector ecosystem |
| **Hosting & Free/Low-Cost Tiers** | Ubiquitous (Supabase, Neon, Render, RDS, Cloud SQL, self-hosted Docker) | Ubiquitous |

### Verdict: **PostgreSQL**
PostgreSQL clearly outperforms MySQL for FitUs due to partial unique indexes (`is_active = true`, `is_current = true`), superior analytical window functions for streaks/progression, native `JSONB`, and a future zero-new-infra path to `pgvector` for RAG.

---

## 4. AI / ML Services Evaluation (Phase 8 Only)

> **Rule:** **Zero AI infrastructure in Phases 1–7.** Do not deploy Python servers, vector DBs, or GPU tooling until core FitUs data exists.

| Technology | When to Use It | Decision |
| :--- | :--- | :--- |
| **Python + FastAPI** | Phase 8 isolated AI sidecar exposing internal endpoints to Spring Boot. | **Adopt in Phase 8** |
| **LLM APIs (hosted)** | Conversational coaching, workout plan suggestions, natural-language summaries of verified user data. Abstract behind a provider interface so vendor switching is trivial. | **Adopt in Phase 8** |
| **RAG + `pgvector` (in PostgreSQL)** | Grounding fitness Q&A in a curated, reviewed exercise & nutrition knowledge base. | **Adopt in Phase 8** (avoid separate Qdrant/Pinecone until scale proves it necessary) |
| **Scikit-learn** | Lightweight progression plateau detection, clustering, or adherence scoring once real dataset size warrants it. | **Optional in Phase 8+** |
| **PyTorch / TensorFlow** | Deep learning / custom CV (e.g., pose estimation from video). | **Not needed** (avoid high cost/complexity unless future video-form analysis becomes a core product) |

---

## 5. Android Application Evaluation (Phase 10 Only)

| Criterion | **Kotlin + Jetpack Compose** *(Recommended)* | **Java (Android Views/XML)** | **Cross-Platform (React Native / Flutter)** |
| :--- | :--- | :--- | :--- |
| **Google/Android Official Status** | Official primary language & UI toolkit | Legacy maintenance path | Third-party ecosystem |
| **Safety & Productivity** | Null safety, coroutines/Flow, concise declarative UI | Verbose, boilerplate-heavy, manual lifecycle bugs | Fast dual-OS UI, extra bridge/plugin layer |
| **Offline Sync & Hardware Integration** | First-class Room DB, WorkManager, Health Connect, Wear OS | Supported but clunkier APIs | Plugin-dependent |
| **Code Reuse with Backend/Web** | Shares OpenAPI contracts; conceptually mirrors Java ecosystem | Shares Java familiarity | React Native shares some JS/TS skills with web |

### Verdict: **Kotlin + Jetpack Compose (Native Android)**
Since Android (not iOS) is the committed mobile target, native Kotlin + Jetpack Compose delivers the best performance, timer reliability, offline Room caching, Health Connect readiness, and long-term maintainability. *(Revisit React Native/Flutter only if iOS becomes a simultaneous day-one requirement.)*

---

## 6. Supporting Tooling & Operations Matrix

| Concern | Recommended Tool | Why It Fits |
| :--- | :--- | :--- |
| **API Documentation** | **Springdoc OpenAPI (Swagger UI / OpenAPI 3.1)** | Auto-generates spec from Spring controllers; powers `openapi-typescript` (web) and OpenAPI Generator (Android). |
| **Authentication** | **Spring Security + Nimbus/OAuth2 JOSE (JWT) + Argon2id + DB-backed rotating refresh tokens** | Standards-based, stateless access tokens with revocable sessions (details in [SECURITY_STRATEGY.md](SECURITY_STRATEGY.md)). |
| **DB Migrations** | **Flyway** | Versioned, deterministic SQL migrations reviewed in Git. |
| **Testing (Backend)** | **JUnit 5 + Mockito + Spring Boot Test + Testcontainers (PostgreSQL)** | Real PostgreSQL integration tests catch SQL/index/constraint bugs that H2 hides. |
| **Testing (Frontend)** | **Vitest + React Testing Library + Playwright (E2E critical paths)** | Fast unit/component tests plus E2E verification for auth, workout logging, and achievement unlock. |
| **Code Quality & Linting** | **Checkstyle/Spotless (Java), ESLint + Prettier + `tsc --noEmit` (TS), ArchUnit / Spring Modulith test** | Enforces style and modular boundaries automatically in CI. |
| **Logging** | **SLF4J + Logback (JSON structured logs in prod) with correlation/request ID (`MDC`)** | Clean observability without heavy setup. |
| **Monitoring & Error Tracking** | **Spring Boot Actuator + Micrometer (+ Sentry optional, Prometheus/Grafana when scaling)** | Built-in health/readiness/metrics endpoints from day one. |
| **CI/CD** | **GitHub Actions** | Automated lint, type-check, test, build (Gradle/Vite), and release pipelines. |
| **Containers & Local Dev** | **Docker + Docker Compose** (PostgreSQL + **Mailpit** for local email verification testing) | Reproducible local development; **keep development local initially**. |
| **Deployment & Hosting** | **Deferred until launch planning** (target categories: static host/CDN for web, container runtime for backend, managed PostgreSQL). | Avoid locking into a specific vendor before MVP stabilization and traffic estimates exist. |
| **Security Scanning** | **Dependabot + OWASP Dependency Check / Trivy in CI** | Automated vulnerability detection for Gradle, npm, and Docker images. |

---

## 7. Final Recommended Stack Summary

| Layer | Final Choice |
| :--- | :--- |
| **Web Frontend** | React + TypeScript + Vite + Tailwind CSS + Radix/shadcn primitives + React Router + TanStack Query + Zustand + React Hook Form/Zod + Recharts + Lucide + Framer Motion |
| **Primary Backend** | Java 21 LTS + Gradle (Kotlin DSL build scripts only; Java app code) + Spring Boot 3.x (Modular Monolith) + Spring Security + Spring Data JPA (+ native SQL/jOOQ for complex analytics) + Springdoc OpenAPI |
| **Database** | PostgreSQL 16/17 + Flyway migrations (+ `pgvector` deferred to Phase 8) |
| **AI Service (Phase 8)** | Python + FastAPI + LLM API abstraction + PostgreSQL `pgvector` RAG |
| **Android App (Phase 10)** | Kotlin + Jetpack Compose + Room + WorkManager |
| **DevOps / QA** | Docker Compose, GitHub Actions, Testcontainers, Vitest, Playwright, Actuator/Micrometer |

### Language Footprint Check
- **Phases 2–7:** 2 application languages only — **TypeScript** (web) + **Java** (backend), plus SQL (PostgreSQL/Flyway). *(Gradle Kotlin DSL is used strictly for build configuration, not backend application logic.)*
- **Phase 8:** Adds **Python** *strictly* for AI/ML workloads where Python has an overwhelming ecosystem advantage.
- **Phase 10:** Adds **Kotlin** *strictly* for native Android development.
