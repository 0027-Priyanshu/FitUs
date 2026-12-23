# FitUs — UI/UX Design Specification

> **Related Docs:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) | [USER_WORKFLOWS.md](USER_WORKFLOWS.md) | [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md)

> **Status of Visual References (Phase 1 Final Review):**
> - **Achievement Badge Reference — CONFIRMED:** The uploaded neon lime-green and electric-purple hexagonal achievement badge image is the approved visual reference for FitUs achievement emblems and cards. *(Store/link the image file inside `docs/assets/` before Phase 2 UI implementation.)*
> - **Website Design References (2 images) — PENDING:** The two website design reference images (colour palette + fitness dashboard layout) remain **pending** until their actual image files are available.
> - **No Invented Measurements:** Do **not** treat the provisional token/spacing/radius values below as extracted from the unavailable website references. They are working dark-theme defaults to be calibrated once the actual website reference images are supplied in Phase 2.

---

## 1. Visual Identity & Theme Strategy

### Theme Strategy
- **Dark-First Signature Experience (`DARK` default):** FitUs's neon lime-green and electric-purple palette shines on deep charcoal/obsidian surfaces—ideal for gym lighting, late-evening tracking, and glowing achievement badges.
- **Accessible Light Mode (`LIGHT` optional):** Supported cleanly via semantic CSS custom properties (swapping surfaces to crisp off-white/slate and darkening lime/purple tokens so WCAG AA contrast holds). Never hardcode raw hex values inside components.

### Provisional Design Tokens (Semantic CSS Variables — Calibrate Against Pending Website References)

| Token | Role | Provisional Dark Default | Notes / Contrast Guidance |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | Page background | `#0B0D12` | Deep obsidian-slate (richer than flat `#000000`) |
| `--bg-surface` | Primary cards / panels | `#131720` | Subtle separation without harsh borders |
| `--bg-elevated` | Modals, active states, popovers | `#1A202C` | Clear interactive layer |
| `--border-subtle` | Card outlines / dividers | `rgba(255, 255, 255, 0.08)` | Crisp minimal framing |
| `--text-primary` | Headings & primary metrics | `#F5F7FA` | High contrast (~16:1 on canvas) |
| `--text-secondary` | Labels & metadata | `#9AA4B2` | Readable secondary tone (≥ 5:1) |
| `--text-muted` | Hints / placeholders | `#667085` | Non-essential text only |
| `--accent-lime` | **Primary Accent** — active CTAs, completed workouts, primary progress, streaks | `#A8FF35` *(neon lime-green)* | Use **dark text (`#0B0D12`)** on solid lime buttons for WCAG AAA contrast! |
| `--accent-lime-glow` | Subtle lime glow ring | `rgba(168, 255, 53, 0.25)` | Reserved for highlights, focus rings, badges |
| `--accent-purple` | **Secondary Accent** — XP/levels, analytics series, strength/PR badges, AI accents | `#8B5CF6` / `#A855F7` *(electric purple)* | Use `#FFFFFF` text on solid purple buttons |
| `--accent-purple-glow` | Subtle purple aura | `rgba(168, 85, 247, 0.28)` | Badge aura, hover glow |
| `--status-success` | Completed sets / target met | `#34D399` | Semantic distinct from brand lime where needed |
| `--status-warning` | Approaching limit / streak reminder | `#FBBF24` | High visibility on dark |
| `--status-danger` | Destructive actions / validation errors | `#F87171` | Clear error feedback |

### Achievement Tier Tokens
| Tier | Frame / Emblem Gradient | Glow Accent |
| :--- | :--- | :--- |
| **Bronze** | Warm copper-amber (`#CD7F32` → `#8C4E1F`) | Subtle amber edge glow |
| **Silver** | Cool metallic slate (`#D8DEE9` → `#7B8794`) | Crisp white-blue sheen |
| **Gold** | Radiant gold (`#FACC15` → `#B45309`) | Warm gold halo |
| **Platinum** | Electric lime ↔ electric purple iridescent (`#A8FF35` → `#A855F7`) | Dual neon aurora glow + subtle sparkle particles |
| **Locked** | Desaturated slate silhouette (`#252B37`) | None (progress bar tinted in category accent) |

---

## 2. Typography & Spacing System

### Typography
- **Display & UI Font:** `Inter` or `Plus Jakarta Sans` (geometric, clean, strong legibility at small mobile sizes).
- **Metric / Milestone Numerals:** `tabular-nums` (`font-variant-numeric: tabular-nums`) on **all** weights, reps, timers, XP counts, calories, and chart axes so numbers never jitter when ticking or updating.
- **Scale:**
  - Hero / Milestone KPI: `36–48px` (`700–800` weight, tight `-0.03em` tracking)
  - Page Title (`H1`): `24–28px` (`700`)
  - Section Title (`H2`): `18–20px` (`600`)
  - Card Title (`H3`): `15–16px` (`600`)
  - Body: `14–15px` (`400–500`)
  - Caption / Badges: `12px` (`500`, uppercase tracking where appropriate)

### Spacing & Radius
- **Base Unit:** `4px` grid (`4, 8, 12, 16, 20, 24, 32, 48px`).
- **Card Padding:** `16px` mobile / `20–24px` desktop.
- **Border Radius:** Cards `16–20px` (`rounded-2xl`), nested controls `10–12px` (`rounded-xl`), pills/badges `9999px`.
- **Elevation:** Prefer surface tint shift + hairline border + subtle neon glow on focused/active hero elements rather than muddy drop shadows.

---

## 3. Achievement Badge Visual Identity

Following the hexagonal glowing badge direction:
- **Emblem Component (`AchievementBadge.tsx`):** Reusable SVG/CSS component supporting `shape: 'hexagon' | 'shield'`, `tier`, `locked`, `size` (`sm`/`md`/`lg`), and `animated` props.
- **Visual Layers:**
  1. Rounded dark card (`--bg-surface`, subtle tier-colored border on hover/unlocked).
  2. Glowing hexagonal or shield emblem centered above title, with soft radial blur halo (`--accent-lime-glow` / `--accent-purple-glow` / tier tint).
  3. Crisp oversized milestone figure (e.g., `7`, `10K`, `50`, `30`) paired with minimal Lucide icon overlay.
  4. Tier pill (`BRONZE`, `SILVER`, `GOLD`, `PLATINUM`) + XP chip (`+200 XP`).
  5. Progress bar beneath for locked badges (e.g., `34 / 50 workouts`) or unlocked date stamp.
  6. **Unlock Animation:** Spring scale-in + subtle SVG stroke draw + lightweight particle burst (CSS/Framer Motion; disabled automatically when `prefers-reduced-motion: reduce`).

---

## 4. Navigation Structure & Responsive Behavior

### Desktop (`≥ 1024px`)
- **Fixed Left Sidebar (`240px`, collapsible to `72px` icon rail):**
  - Brand mark (**FitUs**)
  - Primary links: **Dashboard**, **Workouts**, **Exercises**, **Analytics**, **Achievements**, **Nutrition**
  - Bottom utility links: **Profile**, **Settings**, *(future: **AI Coach** badge slot)*
- **Top Bar (`64px`):** Global page title / date, quick **Start Workout** button (neon lime primary CTA), notifications bell (unread dot), user avatar + Level badge.

### Tablet (`768px–1023px`)
- Collapsed icon sidebar + scrollable single/two-column dashboard grids.

### Mobile (`< 768px`)
- **Sticky Top Bar:** FitUs logo / screen title, notification bell, avatar.
- **Bottom Navigation Bar (5 max items):** **Home**, **Workouts**, **+ Start** *(elevated center lime FAB)*, **Analytics**, **More** *(links to Exercises, Achievements, Nutrition, Profile, Settings)*.
- **Active Workout Mode (All Viewports):** Dedicated distraction-free shell hiding sidebar/bottom nav during live set logging so touch targets are huge (≥ `44px × 44px`), rest timer stays pinned, and accidental navigation warns before leaving.

---

## 5. Screen-by-Screen UI Specification

| # | Screen | Route | Primary Purpose & Key Components | Connects To |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Landing Page** | `/` | Hero value prop (dark + lime/purple visual preview), interactive badge/analytics preview cards, feature highlights, clear CTA ("Start Free" / "Sign In"). | `/register`, `/login` |
| 2 | **Login & Registration** | `/login`, `/register` | Split/centered card on dark glow backdrop, email/password fields, password strength bar, inline validation, forgot-password link. | `/onboarding` (new) or `/dashboard` |
| 3 | **Onboarding** | `/onboarding` | 3-step progress bar: (1) Profile/Units/Timezone, (2) Fitness Goal & Weekly Target, (3) Suggested Calorie/Macro Preview (editable). Skippable optional fields clearly marked. | `/dashboard` |
| 4 | **Main Dashboard** | `/dashboard` | Greeting + XP/Level strip + **separate Daily & Weekly Streak pills** (honoring planned rest days); Daily Summary KPI tiles (Workout status, Est. kcal burned, Consumed vs. target, Water); Today's Workout Hero Card (`Start Workout` lime CTA); Mon–Sun activity strip; Quick Actions row; Recent/Next Achievement preview card; Goal progress widget. | All core modules |
| 5 | **Workout Planner** | `/workouts` | Active Plan banner + Weekly Schedule calendar strip (Mon–Sun drag/assign); Routine/Plan cards list; History tab; "New Plan" builder & starter templates gallery. | `/workouts/active/:id`, `/workouts/plans/:id`, `/exercises` |
| 6 | **Exercise Library** | `/exercises` | Search bar + filter chips (Muscle Group, Category, Equipment, Difficulty); responsive card grid; Exercise Detail drawer/modal (instructions, primary/secondary muscle tags, PR badge, recent chart, "Create Custom Exercise"). | `/workouts` |
| 7 | **Active Workout Screen** | `/workouts/active/:sessionId` | Distraction-free layout: elapsed timer + Finish/Discard buttons; Exercise cards with collapsible set table (`Set`, `Prev`, `kg/lb`, `Reps`, `RPE`, `Type`, `✓`); **pinned Rest Timer bar/ring** (`-15s`, `+15s`, `Skip`, pause); offline/sync status dot; Add/Swap Exercise drawer. | Post-finish Summary → `/workouts` or `/dashboard` (+ badge unlock modal!) |
| 8 | **Progress Analytics** | `/analytics` | Sticky Time Range selector (`7D`–`ALL`); KPI delta strip; Weight Trend chart; Exercise Strength Progression (`e1RM` / Max Weight / Volume) selector + chart; Workout Frequency & Consistency heatmap; Muscle-Group Distribution chart (horizontal bar or radar); Personal Records timeline; Weekly/Monthly report summary cards. | `/exercises`, `/workouts` |
| 9 | **Achievements** | `/achievements` | Level & XP hero card (large Level numeral, glowing progress bar, **separate Daily Workout Streak & Weekly Consistency Streak** counters); Filter tabs (`All`, `Unlocked`, `In Progress`) + Tier/Category filters; Hexagonal/Shield Glowing Badge Grid (per confirmed badge reference); Badge Detail modal (progress history, unlock date, XP, Pin to Profile toggle). | `/profile` |
| 10 | **Nutrition Dashboard** | `/nutrition` | Date switcher (`< Today >`); Calorie Hero Ring (Consumed / Target / Remaining) + P/C/F progress bars; Water Intake quick-log card (`+250 ml`, `+500 ml`, Undo); Meal slots (`Breakfast`, `Lunch`, `Dinner`, `Snack`) with inline `+ Add Food` search modal, Recent/Copy Yesterday shortcuts, and Custom Food creator. | `/dashboard`, `/settings` (targets) |
| 11 | **User Profile** | `/profile` | Avatar, display name, join date, Level/XP badge, **separate Daily & Weekly Streak stats**; **Featured Achievements Shelf** (3–6 pinned hexagonal glowing badges); Active Fitness Goal card; quick links to Edit Profile & Data Export. | `/achievements`, `/settings` |
| 12 | **Settings** | `/settings` | Organized tabs: **Account** (email, password change, sessions/logout all), **Preferences** (Units `kg/cm` vs `lb/ft`, Theme Dark/Light/System, Timezone, default rest timer), **Goals & Targets** (recalculate or override TDEE/macros), **Notifications**, **Privacy & Data** (Export JSON/CSV, Delete Account). | `/login` (on logout/delete) |

---

## 6. Core Reusable Component Library (Planned)

- **Layout & Surface:** `AppShell`, `PageHeader`, `MetricCard`, `SectionCard`, `EmptyState`, `SkeletonCard`, `ErrorBoundaryCard`
- **Brand & Data Viz:** `NeonButton` (lime primary, purple secondary, ghost), `ProgressRing`, `MacroBar`, `TimeRangeTabs`, `ChartTooltip`, `ChartWrapper`
- **Fitness Domain:** `WorkoutTimerBar`, `SetRow`, `MuscleTag`, `StreakPill`, `ExerciseCard`
- **Gamification:** `AchievementBadge` (hexagonal/shield glowing emblem), `AchievementCard`, `XpProgressBar`, `UnlockCelebrationModal`
- **Forms & Feedback:** `ConfirmDialog`, `ToastRegion`, `UnitInput` (handles metric/imperial display conversion transparently)

---

## 7. Accessibility Checklist (WCAG 2.1 AA)

- Never rely solely on lime vs. purple color to convey state—pair with icons and text labels.
- Verify dark text (`#0B0D12`) on `--accent-lime` (`#A8FF35`) buttons; never white text on lime.
- Full keyboard navigation + visible focus rings (`--accent-lime` outline) across all modals, tabs, and set inputs.
- Respect `prefers-reduced-motion` for all Framer Motion transitions, glow pulses, and badge particle bursts.
- Screen-reader-friendly chart summaries (`aria-label` + compact accessible table fallback option for key metrics).
- Minimum `44px × 44px` tap targets on Active Workout and Mobile Bottom Nav.
