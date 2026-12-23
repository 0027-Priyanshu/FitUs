# FitUs — Security Strategy & Code Quality Standards

> **Related Docs:** [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) | [DATABASE_DESIGN.md](DATABASE_DESIGN.md) | [TECHNOLOGY_STACK.md](TECHNOLOGY_STACK.md)

---

## 1. Security Architecture Overview

FitUs handles personal health/biometric data (weight, body fat, fitness habits, nutrition). Security and privacy isolation are built into the foundation from Phase 3—not bolted on during Phase 9.

### Threat Model Priorities
1. **Cross-User Data Exposure (IDOR / BOLA):** Preventing User A from reading or mutating User B's workouts, meals, weight logs, or achievements.
2. **Account Takeover & Session Theft:** Strong hashing, rotating tokens, brute-force throttling, reuse detection.
3. **Gamification Integrity:** Preventing users from forging XP or unlocking badges via API manipulation.
4. **Injection & Input Abuse:** SQLi, XSS, oversized payloads, resource exhaustion.
5. **Sensitive Data Leakage:** Avoiding PII leaks in logs, error traces, URLs, or future Phase 8 LLM prompts.

---

## 2. Authentication & Session Design

| Control | Standard |
| :--- | :--- |
| **Password Hashing** | **Argon2id** (`Argon2PasswordEncoder` in Spring Security) with memory-hard parameters tuned to ~150–300 ms per hash on target hardware. Never plain SHA/MD5; preferred over BCrypt for GPU/ASIC resistance. |
| **Password Policy** | Minimum 10 characters (max 128 to prevent DoS hashing); encourage passphrases; reject trivially common passwords. No forced arbitrary rotation. |
| **Access Tokens (JWT)** | Short-lived (**15 minutes**), signed asymmetrically (`RS256` or `EdDSA` so future internal services can verify via public key), minimal claims (`sub`, `role`, `iat`, `exp`, `jti`). Zero PII (`email`/name) inside JWT claims. |
| **Refresh Tokens** | Opaque 256-bit CSPRNG token; **SHA-256 hash stored in `refresh_tokens`** (never raw token). Lifetime 7–30 days. |
| **Token Rotation & Reuse Detection** | Every `/auth/refresh` revokes the old token and issues a new token within the same `family_id`. If an already-revoked token is replayed, **revoke the entire `family_id`** immediately and force re-login (theft signal). |
| **Web Storage Pattern** | Access JWT in **JS memory only** (never `localStorage`). Refresh token in **`HttpOnly; Secure; SameSite=Lax`** cookie scoped to `/api/v1/auth` with CSRF protection (`Origin`/`Referer` verification + custom header e.g. `X-Requested-With`). |
| **Mobile Storage Pattern (Phase 10)** | Refresh token opted in via `X-Client-Type: mobile` header and stored solely in Android Keystore / EncryptedSharedPreferences. |
| **Password Reset / Email Verify** | Cryptographically random single-use tokens stored hashed, 30–60 min TTL for reset, invalidated on password change; changing password revokes all active refresh tokens. **Email verification is mandatory for production accounts** (tested locally via **Mailpit**). |

---

## 3. Authorization & User-Specific Data Isolation

- **Roles:** Minimal initial set — `USER` (default) and `ADMIN` (curating global `exercises`, `achievements`, and verified `food_items`). Avoid unnecessary role hierarchies.
- **Deny-by-Default Security Filter Chain:** Every endpoint requires authentication unless explicitly allow-listed (`/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/refresh`, `/api/v1/auth/forgot-password`, `/api/v1/auth/reset-password`, public health check).
- **Mandatory Ownership Enforcement:**
  - Every query/mutation on user-owned data includes `AND user_id = :currentUserId` derived strictly from the validated security context (`JwtAuthenticationToken.sub`)—**never** from a client-supplied `userId` request body or path parameter.
  - Non-existent vs. unauthorized resource returns `404 Not Found` (not `403`) where appropriate to avoid leaking existence of other users' UUIDs.
  - Custom exercises and custom foods are visible only when `is_system = true` (or `is_verified = true` for global foods) **OR** `created_by_user_id = :currentUserId`.
- **Server-Only Gamification:** Zero public API endpoints exist to award XP, set streaks, or unlock achievements.

---

## 4. OWASP Top 10 Mitigations

| Risk Area | FitUs Mitigation |
| :--- | :--- |
| **SQL Injection** | Parameterized JPA/Spring Data queries & named parameters on native analytics SQL; zero string concatenation of user input into SQL. |
| **XSS** | React auto-escapes rendered output; strict ban on `dangerouslySetInnerHTML`; Content-Security-Policy (CSP) headers deployed at CDN/web edge. |
| **CSRF** | `SameSite=Lax` HttpOnly refresh cookie + strict `Origin` check + custom header check on `/auth/refresh` & `/auth/logout`. |
| **CORS** | Explicit allow-list of frontend origins via environment variable (`CORS_ALLOWED_ORIGINS`); never `*` with `allowCredentials(true)`. |
| **Rate Limiting & Brute Force** | Stricter limits on `/auth/*` (e.g., 5–10 attempts/min per IP + email key), moderate limits on search/mutations, strict limits on Phase 8 `/ai/*` (cost control). Implemented via Bucket4j (in-memory single instance, Redis-backed when scaling horizontally). |
| **Input Validation** | Jakarta Bean Validation (`@Valid`) on every backend DTO + Zod on frontend; strict enum parsing, numeric bounds, max payload sizes (e.g., 1 MB JSON body limit). |
| **Security Headers** | HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, minimal `Permissions-Policy`. |
| **Secure Error Responses** | Global `@RestControllerAdvice` emits RFC 7807 `ProblemDetail` with correlation `traceId`. Stack traces, SQL errors, and internal class names are **never** exposed to clients. |
| **Secrets & Env Management** | Zero hardcoded credentials, JWT private keys, DB URLs, or API keys in Git. `.env.example` documents required keys; production secrets injected via host secret manager. Pre-commit/CI secret scanning enabled. |
| **Dependency & Supply Chain** | Automated Dependabot alerts + OWASP Dependency Check / Trivy container scan in CI. |
| **Future AI Privacy (Phase 8)** | Explicit opt-in consent; strip email/name/credentials before sending context to external LLM APIs; prompt-injection separation between system instructions and user/retrieved content; clear medical disclaimer. |

---

## 5. Logging, Auditing & Privacy Rules

- **Structured Logging:** JSON logs in staging/prod with `traceId`, `module`, `event`, `latencyMs`, and sanitized `userId` (UUID only).
- **Never Log:** Passwords, raw JWTs, refresh tokens, reset tokens, cookies, Authorization headers, or full sensitive request bodies.
- **Audit Logs:** Persist security & integrity events (`LOGIN_SUCCESS`, `LOGIN_FAILED`, `TOKEN_REUSE_DETECTED`, `PASSWORD_CHANGED`, `COMPLETED_WORKOUT_EDITED`, `COMPLETED_WORKOUT_DELETED`, `ACCOUNT_DELETED`, `ADMIN_CATALOG_UPDATE`) to `audit_logs`.
- **Completed Workout Integrity:** Edits or deletions of completed workouts must record before/after metadata in `audit_logs`, trigger deterministic recalculation of affected stats/PRs, and **never silently revoke** previously earned achievements.
- **Launch Gate:** Do **not** expose real user data to production until **Phase 9A** (mandatory security, backup restore, and E2E gate) passes. See [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).
- **Health Data Privacy:** Support full user data export and self-service deletion (aligned with India's DPDP Act and GDPR principles).

---

## 6. Code Quality & Engineering Standards

These rules govern **every** implementation phase (Phases 2–10):

### General Principles
- Clean, modular, single-responsibility classes/components; avoid duplicated business logic (e.g., formula helpers live in one canonical place).
- Favor simple, explicit code over premature abstractions or design-pattern bloat.
- No speculative dependencies—justify every new library against existing capabilities first.
- All configuration externalized (`application.yml` profiles + env vars; Vite `VITE_*` public-only vars).

### Backend (Java / Spring Boot)
- **Java 21 LTS + Gradle (Kotlin DSL build scripts only):** Backend application code and tests stay strictly Java—no Kotlin in backend application logic.
- Package-by-feature modular boundaries verified with **Spring Modulith / ArchUnit**.
- Java `record` DTOs for request/response contracts; **never expose JPA entities directly** from controllers.
- Explicit `@Transactional(readOnly = true)` on read paths and tight write transactions; watch N+1 queries (use `JOIN FETCH`, entity graphs, or projection queries).
- Explicit `Clock` injection (`java.time.Clock`) so streak, timezone, and token expiry logic are 100% deterministic in tests.
- Formatting & static hygiene via Spotless/Checkstyle in CI.

### Frontend (React / TypeScript)
- Strict TypeScript (`"strict": true`, no lazy `any`).
- Mirror backend modules inside `src/features/*`.
- Use OpenAPI-generated API types instead of hand-copied DTO interfaces.
- Keep components focused and accessible; separate server state (TanStack Query) from minimal client state (Zustand).
- Zero hardcoded colors—use semantic CSS/Tailwind design tokens.
- Verify `tsc --noEmit`, ESLint, Prettier, unit tests, and production build before merging.

### Testing Strategy (Testing Pyramid)
| Layer | Tools | Minimum Focus |
| :--- | :--- | :--- |
| **Unit Tests** | JUnit 5 + Mockito (backend), Vitest (frontend) | Formulas (`e1RM`, TDEE/macros, MET calories, unit conversion, XP/level curve, streak calculation), validation rules, state reducers. |
| **Integration Tests** | Spring Boot Test + **Testcontainers (PostgreSQL)** | Auth flows + refresh reuse detection, Flyway migrations from empty DB, ownership/IDOR checks, atomic workout completion + outbox → achievement/XP idempotency, analytics SQL queries. |
| **Component Tests** | React Testing Library | Active workout set logging, rest timer, onboarding validation, nutrition logging, badge rendering (locked/unlocked). |
| **End-to-End Tests** | Playwright (critical paths only) | Register → Onboard → Create/Start Workout → Log Sets → Complete → Verify Analytics & Unlocked Achievement → Log Meal/Water. |
| **Coverage Target** | ≥ 70% on core domain/service modules | Prioritize high-risk logic over chasing 100% on boilerplate getters/config. |
