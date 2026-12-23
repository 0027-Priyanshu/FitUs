import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  BarChart3,
  Check,
  Dumbbell,
  Flame,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  Utensils,
} from 'lucide-react'
import { FitUsLogo } from '@/components/common/FitUsLogo'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { ProgressRing } from '@/components/common/ProgressRing'
import { AchievementBadge } from '@/components/gamification/AchievementBadge'
import { MOCK_ACHIEVEMENTS } from '@/data/achievements'
import { LANDING_TESTIMONIALS_SAMPLE } from '@/data/analytics'

const FEATURE_ITEMS = [
  {
    icon: Dumbbell,
    title: 'Smart Workout Planner',
    description:
      'Build weekly splits, log sets, reps, weight & RPE with built-in rest timers and distraction-free gym mode.',
    accent: 'text-lime bg-lime-soft border-lime/20',
  },
  {
    icon: BarChart3,
    title: 'Data-Driven Analytics',
    description:
      'Track estimated 1RM curves, training volume, muscle-group balance, weight trends, and personal records.',
    accent: 'text-purple-bright bg-purple-soft border-purple/25',
  },
  {
    icon: Trophy,
    title: 'Verified Achievements & XP',
    description:
      'Earn Bronze to Platinum hexagonal badges through real consistency. Daily & weekly streaks respect rest days.',
    accent: 'text-amber-accent bg-amber-accent/10 border-amber-accent/25',
  },
  {
    icon: Utensils,
    title: 'Nutrition & Hydration',
    description:
      'Log macros and water effortlessly with Indian & vegetarian meal examples and clear daily calorie targets.',
    accent: 'text-emerald-accent bg-emerald-accent/10 border-emerald-accent/25',
  },
]

export function LandingPage() {
  const streakBadge = MOCK_ACHIEVEMENTS.find((a) => a.code === 'STREAK_7_DAYS')!
  const burnBadge = MOCK_ACHIEVEMENTS.find((a) => a.code === 'CALORIES_10K')!
  const centuryBadge = MOCK_ACHIEVEMENTS.find((a) => a.code === 'WORKOUTS_50')!

  return (
    <div className="min-h-screen bg-canvas text-primary">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus:outline-none">
            <FitUsLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-secondary">
            <a href="#features" className="hover:text-primary transition-colors">
              Features
            </a>
            <a href="#preview" className="hover:text-primary transition-colors">
              Preview
            </a>
            <a href="#achievements" className="hover:text-primary transition-colors">
              Achievements
            </a>
            <a href="#community" className="hover:text-primary transition-colors">
              Stories
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/login">Login</Link>
            </Button>
            <Button variant="lime" size="sm" asChild>
              <Link to="/register">
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero-aurora relative overflow-hidden border-b border-border-subtle">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:items-center lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-6 space-y-6"
          >
            <Badge variant="lime" className="gap-1.5 px-3 py-1">
              <Sparkles className="h-3 w-3" />
              FitUs Phase 2 Interactive Preview
            </Badge>

            <h1 className="text-4xl font-extrabold tracking-tight leading-[1.08] sm:text-5xl lg:text-[56px]">
              Your Fitness.{' '}
              <span className="text-lime">Your Journey.</span>
            </h1>

            <p className="max-w-xl text-base text-secondary leading-relaxed sm:text-lg">
              Plan smarter workouts, track strength progression with real analytics,
              log everyday nutrition including Indian vegetarian meals, and earn
              glowing milestone badges built around lasting consistency.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="lime" size="lg" asChild>
                <Link to="/dashboard">
                  <Play className="h-4 w-4 fill-current" />
                  Explore Live Dashboard
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link to="/onboarding">Try Onboarding Flow</Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-secondary">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-lime" />
                Dual Daily &amp; Weekly Streaks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-lime" />
                Indian &amp; Vegetarian Nutrition Demo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-purple-bright" />
                Privacy-First Architecture
              </span>
            </div>
          </motion.div>

          {/* Hero Live Product Preview */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <Card className="relative overflow-hidden border-border-strong p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted">Sample Dashboard Preview</p>
                  <p className="text-lg font-bold tracking-tight">
                    Ready to <span className="text-lime">forge</span> greatness.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-accent/25 bg-elevated px-3 py-1.5">
                  <Flame className="h-4 w-4 text-amber-accent" />
                  <span className="text-xs font-bold tabular-nums">9 days</span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-4">
                  <ProgressRing value={1850} max={2250} size={84} strokeWidth={7} color="var(--accent-lime)">
                    <span className="text-sm font-bold tabular-nums">1,850</span>
                    <span className="text-[10px] text-muted">kcal</span>
                  </ProgressRing>
                  <span className="mt-2 text-xs font-medium text-secondary">Calories</span>
                </div>
                <div className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-4">
                  <ProgressRing value={4} max={5} size={84} strokeWidth={7} color="var(--accent-emerald)">
                    <span className="text-sm font-bold tabular-nums">4 / 5</span>
                    <span className="text-[10px] text-muted">days</span>
                  </ProgressRing>
                  <span className="mt-2 text-xs font-medium text-secondary">Weekly Goal</span>
                </div>
                <div className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-4">
                  <ProgressRing value={2250} max={3000} size={84} strokeWidth={7} color="var(--accent-purple)">
                    <span className="text-sm font-bold tabular-nums">2.25L</span>
                    <span className="text-[10px] text-muted">of 3L</span>
                  </ProgressRing>
                  <span className="mt-2 text-xs font-medium text-secondary">Hydration</span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-tile border border-lime/20 bg-gradient-to-r from-lime-soft via-surface to-purple-soft p-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-lime">
                    Today&apos;s Session
                  </p>
                  <p className="text-sm font-bold text-primary">Lower Body Power</p>
                  <p className="text-xs text-secondary">50 min • 5 exercises • ~430 est. kcal</p>
                </div>
                <Button size="sm" variant="lime" asChild>
                  <Link to="/workouts/active/plan-lower-power">
                    Start <Play className="h-3 w-3 fill-current" />
                  </Link>
                </Button>
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl mb-10">
          <Badge variant="purple" className="mb-3">Platform Modules</Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Everything you need to stay consistent—in one dark, focused workspace.
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_ITEMS.map(({ icon: Icon, title, description, accent }) => (
            <Card key={title} hover className="p-5 flex flex-col gap-3">
              <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold">{title}</h3>
              <p className="text-xs text-secondary leading-relaxed">{description}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Workout / Analytics / Nutrition Preview Strip */}
      <section id="preview" className="border-y border-border-subtle bg-recessed/50 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="p-5 space-y-3">
              <Badge variant="lime">Workout Tracking</Badge>
              <h3 className="text-lg font-bold">Fast, focused set logging</h3>
              <p className="text-xs text-secondary">
                Pre-filled previous weights, RPE, warmup tags, and an accurate background-safe rest timer.
              </p>
              <div className="rounded-xl border border-border-subtle bg-recessed p-3 text-xs space-y-2 tabular-nums">
                <div className="flex items-center justify-between text-muted text-[10px] uppercase">
                  <span>Set</span><span>Weight</span><span>Reps</span><span>Done</span>
                </div>
                {[
                  ['1', '80 kg', '10', true],
                  ['2', '82.5 kg', '8', true],
                  ['3', '85 kg', '6', false],
                ].map(([s, w, r, done]) => (
                  <div key={String(s)} className="flex items-center justify-between border-t border-border-subtle pt-2">
                    <span className="font-semibold text-primary">{s}</span>
                    <span>{w}</span>
                    <span>{r}</span>
                    <span className={done ? 'text-lime font-bold' : 'text-muted'}>
                      {done ? '✓ Logged' : 'Next'}
                    </span>
                  </div>
                ))}
              </div>
              <Button variant="ghost" size="sm" asChild className="px-0 text-lime hover:bg-transparent">
                <Link to="/workouts">Open Workout Planner →</Link>
              </Button>
            </Card>

            <Card className="p-5 space-y-3">
              <Badge variant="purple">Progress Analytics</Badge>
              <h3 className="text-lg font-bold">See every kilo of progress</h3>
              <p className="text-xs text-secondary">
                Weekly summaries, strength e1RM trends, muscle-group balance, and verified PR timelines.
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1 tabular-nums">
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-[11px] text-muted">Bench Press e1RM</p>
                  <p className="text-lg font-bold text-lime">100 kg</p>
                  <p className="text-[10px] text-emerald-accent">+6.5 kg (sample)</p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-[11px] text-muted">Monthly Volume</p>
                  <p className="text-lg font-bold text-purple-bright">118.4 t</p>
                  <p className="text-[10px] text-secondary">4 PRs hit</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" asChild className="px-0 text-purple-bright hover:bg-transparent">
                <Link to="/analytics">View Analytics Preview →</Link>
              </Button>
            </Card>

            <Card className="p-5 space-y-3">
              <Badge variant="emerald">Nutrition &amp; Wellness</Badge>
              <h3 className="text-lg font-bold">Built for real everyday meals</h3>
              <p className="text-xs text-secondary">
                Track calories, protein, carbs, fat, and water—including Indian &amp; vegetarian home foods.
              </p>
              <div className="space-y-2 rounded-xl border border-border-subtle bg-recessed p-3 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-secondary">Paneer Bhurji (1 katori)</span>
                  <span className="font-semibold text-primary">21g P • 323 kcal</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Moong Dal Chilla (2 pcs)</span>
                  <span className="font-semibold text-primary">15g P • 235 kcal</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Yellow Dal Tadka</span>
                  <span className="font-semibold text-primary">11g P • 216 kcal</span>
                </div>
              </div>
              <Button variant="ghost" size="sm" asChild className="px-0 text-emerald-accent hover:bg-transparent">
                <Link to="/nutrition">Explore Nutrition Demo →</Link>
              </Button>
            </Card>
          </div>
        </div>
      </section>

      {/* Achievement Showcase */}
      <section id="achievements" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 space-y-4">
            <Badge variant="lime">Gamification System</Badge>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Consistency deserves to look legendary.
            </h2>
            <p className="text-sm text-secondary leading-relaxed">
              Every badge on FitUs will be validated server-side from real workouts,
              streaks, and milestones—never spoofed clicks. Progress from Bronze to
              Platinum with glowing hexagonal and shield emblems.
            </p>
            <Button variant="purple" asChild>
              <Link to="/achievements">
                <Trophy className="h-4 w-4" />
                View All Badges
              </Link>
            </Button>
          </div>

          <div className="lg:col-span-7 grid gap-4 sm:grid-cols-3">
            {[streakBadge, burnBadge, centuryBadge].map((b) => (
              <Card
                key={b.id}
                className="flex flex-col items-center p-5 text-center border-border-strong bg-gradient-to-b from-surface to-recessed"
              >
                <AchievementBadge achievement={b} size="md" />
                <h3 className="mt-3 text-sm font-bold text-primary">{b.title}</h3>
                <p className="mt-1 text-[11px] text-secondary line-clamp-2">{b.description}</p>
                <span className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {b.unlocked ? `${b.tier} • Unlocked` : `${b.progress}/${b.target} ${b.unit}`}
                </span>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Illustrative Social Proof */}
      <section id="community" className="border-t border-border-subtle bg-recessed/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Designed for real training journeys
              </h2>
              <p className="mt-1 text-xs text-muted">
                Illustrative sample testimonials for Phase 2 UI demonstration only.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {LANDING_TESTIMONIALS_SAMPLE.map((t) => (
              <Card key={t.name} className="p-5 flex flex-col justify-between gap-4">
                <p className="text-sm text-secondary leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                <div className="border-t border-border-subtle pt-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-primary">{t.name}</p>
                    <p className="text-[11px] text-muted">{t.role}</p>
                  </div>
                  <Badge variant="lime" className="text-[10px]">{t.metric}</Badge>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border-subtle bg-canvas py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <FitUsLogo />
          <div className="flex flex-wrap gap-5 text-xs text-secondary">
            <Link to="/dashboard" className="hover:text-primary">Dashboard</Link>
            <Link to="/workouts" className="hover:text-primary">Workouts</Link>
            <Link to="/exercises" className="hover:text-primary">Exercises</Link>
            <Link to="/analytics" className="hover:text-primary">Analytics</Link>
            <Link to="/achievements" className="hover:text-primary">Achievements</Link>
            <Link to="/nutrition" className="hover:text-primary">Nutrition</Link>
          </div>
          <p className="text-xs text-muted">
            © 2026 FitUs • Phase 2 Frontend Preview
          </p>
        </div>
      </footer>
    </div>
  )
}
