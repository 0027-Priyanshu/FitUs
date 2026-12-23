import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  Check,
  Clock,
  Droplets,
  Dumbbell,
  Library,
  Play,
  Target,
  Trophy,
  Utensils,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ProgressRing } from '@/components/common/ProgressRing'
import { StreakPills } from '@/components/common/StreakPills'
import { AchievementBadge } from '@/components/gamification/AchievementBadge'
import { useAuth } from '@/features/auth/AuthContext'
import { fitusApi } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { MOCK_ACHIEVEMENTS } from '@/data/achievements'
import { DASHBOARD_HEART_RATE_SAMPLE } from '@/data/analytics'
import { MOCK_WORKOUT_HISTORY, WEEKLY_CALENDAR_TEMPLATE } from '@/data/workouts'
import { formatNumber, formatWeight } from '@/lib/utils'

export function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const profile = useFitUsStore((s) => s.profile)
  const plans = useFitUsStore((s) => s.plans)
  const mealEntries = useFitUsStore((s) => s.mealEntries)
  const waterMl = useFitUsStore((s) => s.waterMl)

  const profileQuery = useQuery({
    queryKey: queryKeys.profile.me,
    queryFn: ({ signal }) => fitusApi.profiles.me(signal),
  })
  const goalsQuery = useQuery({
    queryKey: queryKeys.goals.all,
    queryFn: ({ signal }) => fitusApi.goals.list(signal),
  })

  const liveProfile = profileQuery.data
  const activeGoal = goalsQuery.data?.find((g) => g.isActive)
  const unitSystem = liveProfile?.preferredUnitSystem ?? profile.unitSystem
  const displayName = liveProfile?.displayName ?? user?.displayName ?? profile.name
  const displayTimezone = liveProfile?.timezone ?? profile.timezone
  const weeklyTarget = liveProfile?.weeklyWorkoutTarget ?? profile.weeklyWorkoutTarget
  const currentWeightKg = liveProfile?.currentWeightKg ?? profile.currentWeightKg
  const targetWeightKg = activeGoal?.targetWeightKg ?? profile.targetWeightKg
  const displayLevel = user?.currentLevel ?? profile.level
  const displayTotalXp = user?.totalXp ?? profile.totalXp
  const displayDailyStreak = user?.dailyStreakCurrent ?? 0
  const displayWeeklyStreak = user?.weeklyStreakCurrent ?? 0

  const consumedKcal = Math.round(mealEntries.reduce((acc, e) => acc + e.calories, 0))
  const consumedProtein = Math.round(mealEntries.reduce((acc, e) => acc + e.protein, 0))
  const completedThisWeek = WEEKLY_CALENDAR_TEMPLATE.filter((d) => d.status === 'completed').length
  const weeklyPct = Math.round((completedThisWeek / Math.max(1, weeklyTarget)) * 100)
  const todaySlot = WEEKLY_CALENDAR_TEMPLATE.find((d) => d.status === 'today')
  const todayPlan = plans.find((p) => p.id === todaySlot?.planId) ?? plans[0]
  const unlockedRecent = MOCK_ACHIEVEMENTS.filter((a) => a.unlocked).slice(0, 2)
  const nextGoalBadge = MOCK_ACHIEVEMENTS.find((a) => !a.unlocked)
  const firstName = displayName.split(' ')[0]

  return (
    <div className="space-y-6">
      {/* Greeting & Aurora Hero Strip (blends Image 1 aurora + Image 2 bold headline) */}
      <section className="hero-aurora rounded-card border border-border-subtle p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-secondary">
              Good morning, {firstName} • {displayTimezone}
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight sm:text-4xl">
              Ready to <span className="text-lime">forge</span> greatness.
            </h1>
            <p className="text-xs text-muted">
              Level {displayLevel} •{' '}
              <span className="text-purple-bright font-semibold tabular-nums">
                {formatNumber(displayTotalXp)} XP
              </span>
            </p>
          </div>

          <div className="flex flex-col items-start gap-2.5 md:items-end">
            <StreakPills
              dailyStreak={displayDailyStreak}
              weeklyStreak={displayWeeklyStreak}
            />
            <div className="w-full md:w-56">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-lime to-purple"
                  style={{ width: `${Math.min(100, (profile.totalXp / profile.nextLevelXp) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Responsive Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Primary Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Weekly Progress Card (Image 2 Pattern) */}
          <Card className="p-5">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-secondary">Weekly Progress</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold tracking-tight tabular-nums">
                      {completedThisWeek} / {weeklyTarget}
                    </span>
                    <span className="text-xs text-muted">workouts completed</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {WEEKLY_CALENDAR_TEMPLATE.map((d) => (
                    <div key={d.day} className="flex flex-col items-center gap-1.5">
                      <span
                        className={
                          d.status === 'completed'
                            ? 'flex h-8 w-8 items-center justify-center rounded-full bg-lime text-lime-ink'
                            : d.status === 'today'
                              ? 'flex h-8 w-8 items-center justify-center rounded-full border-2 border-lime bg-lime-soft text-lime text-[10px] font-bold'
                              : d.status === 'rest'
                                ? 'flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-border-strong text-muted text-[10px]'
                                : 'flex h-8 w-8 items-center justify-center rounded-full border border-border-strong text-secondary text-[10px]'
                        }
                        title={`${d.day}: ${d.status}`}
                      >
                        {d.status === 'completed' ? (
                          <Check className="h-4 w-4 stroke-[2.8]" />
                        ) : d.status === 'rest' ? (
                          'R'
                        ) : (
                          d.short
                        )}
                      </span>
                      <span className="text-[10px] font-medium text-muted">{d.short}</span>
                    </div>
                  ))}
                </div>
              </div>

              <ProgressRing
                value={completedThisWeek}
                max={weeklyTarget}
                size={108}
                strokeWidth={9}
                color="var(--accent-lime)"
                ariaLabel="Weekly workout progress"
              >
                <span className="text-xl font-extrabold text-lime tabular-nums">
                  {Math.min(100, weeklyPct)}%
                </span>
                <span className="text-[10px] text-muted">this week</span>
              </ProgressRing>
            </div>
          </Card>

          {/* Daily Progress Triple Rings (Image 1 Pattern) */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Daily Progress</CardTitle>
                <p className="text-xs text-muted mt-0.5">Sample daily targets &amp; activity</p>
              </div>
              <Badge variant="default">Today</Badge>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3 sm:gap-5">
                <div className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-3 sm:p-4">
                  <ProgressRing
                    value={consumedKcal}
                    max={profile.dailyCalorieTarget}
                    size={90}
                    strokeWidth={7}
                    color="var(--accent-lime)"
                    ariaLabel="Calories consumed"
                  >
                    <span className="text-sm font-bold tabular-nums">{formatNumber(consumedKcal)}</span>
                    <span className="text-[10px] text-muted">/ {formatNumber(profile.dailyCalorieTarget)}</span>
                  </ProgressRing>
                  <span className="mt-2.5 text-xs font-semibold text-primary">Calories</span>
                  <span className="text-[10px] text-muted">kcal logged</span>
                </div>

                <div className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-3 sm:p-4">
                  <ProgressRing
                    value={waterMl}
                    max={profile.waterTargetMl}
                    size={90}
                    strokeWidth={7}
                    color="var(--accent-emerald)"
                    ariaLabel="Water intake"
                  >
                    <span className="text-sm font-bold tabular-nums">
                      {(waterMl / 1000).toFixed(2)}L
                    </span>
                    <span className="text-[10px] text-muted">/ {(profile.waterTargetMl / 1000).toFixed(1)}L</span>
                  </ProgressRing>
                  <span className="mt-2.5 text-xs font-semibold text-primary">Water</span>
                  <span className="text-[10px] text-muted">hydration</span>
                </div>

                <div className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-3 sm:p-4">
                  <ProgressRing
                    value={47}
                    max={60}
                    size={90}
                    strokeWidth={7}
                    color="var(--accent-purple)"
                    ariaLabel="Active time"
                  >
                    <span className="text-sm font-bold tabular-nums">47</span>
                    <span className="text-[10px] text-muted">min</span>
                  </ProgressRing>
                  <span className="mt-2.5 text-xs font-semibold text-primary">Active Time</span>
                  <span className="text-[10px] text-muted">est. session</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Today's Workout Hero Card (Image 2 Pattern) */}
          {todayPlan && (
            <Card className="relative overflow-hidden border-lime/25 bg-gradient-to-br from-elevated via-surface to-canvas p-5 sm:p-6">
              <div
                className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-lime/15 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <Badge variant="lime">Today&apos;s Workout</Badge>
                  <h2 className="text-2xl font-bold tracking-tight">{todayPlan.name}</h2>
                  <p className="max-w-md text-xs text-secondary">{todayPlan.description}</p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-secondary">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-lime" />
                      {todayPlan.durationMin} min
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Dumbbell className="h-3.5 w-3.5 text-purple-bright" />
                      {todayPlan.exercises.length} exercises
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5 text-emerald-accent" />
                      {todayPlan.difficulty}
                    </span>
                  </div>
                </div>

                <Button
                  size="lg"
                  variant="lime"
                  onClick={() => navigate(`/workouts/active/${todayPlan.id}`)}
                  className="shrink-0"
                >
                  Start Workout
                  <Play className="h-4 w-4 fill-current" />
                </Button>
              </div>
            </Card>
          )}

          {/* Quick Actions (Image 2 Pattern) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { to: '/workouts', label: 'Workouts', icon: Dumbbell, color: 'text-lime' },
              { to: '/exercises', label: 'Exercises', icon: Library, color: 'text-purple-bright' },
              { to: '/analytics', label: 'Analytics', icon: BarChart3, color: 'text-emerald-accent' },
              { to: '/nutrition', label: 'Nutrition', icon: Utensils, color: 'text-amber-accent' },
            ].map(({ to, label, icon: Icon, color }) => (
              <Link
                key={to}
                to={to}
                className="group flex flex-col items-center justify-center gap-2 rounded-card border border-border-subtle bg-surface p-4 transition-all hover:border-border-strong hover:bg-elevated"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-recessed border border-border-subtle group-hover:border-lime/30">
                  <Icon className={`h-5 w-5 ${color}`} />
                </span>
                <span className="text-xs font-semibold text-primary">{label}</span>
              </Link>
            ))}
          </div>

          {/* Activity Trend Chart (Image 1 Chart Style) */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Activity Intensity Trend</CardTitle>
                <p className="text-xs text-muted mt-0.5">Illustrative heart-rate rhythm sample</p>
              </div>
              <Badge variant="lime" className="tabular-nums">78 BPM avg</Badge>
            </CardHeader>
            <CardContent>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={DASHBOARD_HEART_RATE_SAMPLE} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashLimeFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#C5F82A" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#C5F82A" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="time" stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} domain={[50, 135]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1A1D2B',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="bpm"
                      stroke="#C5F82A"
                      strokeWidth={2.2}
                      fill="url(#dashLimeFill)"
                      name="BPM"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Secondary Column */}
        <div className="lg:col-span-4 space-y-5">
          {/* Nutrition & Hydration Compact Card */}
          <Card>
            <CardHeader>
              <CardTitle>Nutrition Snapshot</CardTitle>
              <Link to="/nutrition" className="text-xs font-medium text-lime hover:underline">
                Log food
              </Link>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-baseline justify-between tabular-nums">
                <div>
                  <span className="text-2xl font-bold">{formatNumber(consumedKcal)}</span>
                  <span className="text-xs text-muted"> / {formatNumber(profile.dailyCalorieTarget)} kcal</span>
                </div>
                <span className="text-xs font-semibold text-emerald-accent">
                  {Math.max(0, profile.dailyCalorieTarget - consumedKcal)} left
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-secondary">Protein</span>
                  <span className="font-semibold tabular-nums">{consumedProtein}g / {profile.proteinTargetG}g</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                  <div
                    className="h-full rounded-full bg-lime"
                    style={{ width: `${Math.min(100, (consumedProtein / profile.proteinTargetG) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-recessed p-3">
                <div className="flex items-center gap-2.5">
                  <Droplets className="h-4 w-4 text-purple-bright" />
                  <div>
                    <p className="text-xs font-semibold tabular-nums">
                      {waterMl} / {profile.waterTargetMl} ml
                    </p>
                    <p className="text-[10px] text-muted">Daily hydration</p>
                  </div>
                </div>
                <Link to="/nutrition" className="text-[11px] font-semibold text-purple-bright hover:underline">
                  + Log
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Achievement Highlights (Image 1 Hexagonal Badges) */}
          <Card>
            <CardHeader>
              <CardTitle>Achievements</CardTitle>
              <Link to="/achievements" className="text-xs font-medium text-lime hover:underline">
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {unlockedRecent.map((badge) => (
                  <Link
                    key={badge.id}
                    to="/achievements"
                    className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-3 text-center transition-colors hover:border-border-strong"
                  >
                    <AchievementBadge achievement={badge} size="sm" />
                    <span className="mt-2 text-[11px] font-bold text-primary line-clamp-1">
                      {badge.title}
                    </span>
                    <span className="text-[10px] text-muted">{badge.tier}</span>
                  </Link>
                ))}
              </div>
              {nextGoalBadge && (
                <div className="rounded-xl border border-purple/25 bg-purple-soft/50 p-3 flex items-center gap-3">
                  <Trophy className="h-4 w-4 text-purple-bright shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-primary truncate">
                      Next: {nextGoalBadge.title}
                    </p>
                    <p className="text-[10px] text-secondary tabular-nums">
                      {nextGoalBadge.progress} / {nextGoalBadge.target} {nextGoalBadge.unit}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity & Upcoming Goal */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <Link to="/workouts" className="text-xs font-medium text-secondary hover:text-primary">
                History
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {MOCK_WORKOUT_HISTORY.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-recessed px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary truncate">{item.title}</p>
                    <p className="text-[10px] text-muted">{item.dateLabel} • {item.durationMin} min</p>
                  </div>
                  <span className="text-xs font-bold text-lime tabular-nums shrink-0">
                    {formatWeight(item.totalVolumeKg, profile.unitSystem)}
                  </span>
                </div>
              ))}

              <div className="mt-3 border-t border-border-subtle pt-3 flex items-center justify-between text-xs">
                <span className="text-secondary">
                  {activeGoal ? (activeGoal.title || activeGoal.goalType.replace(/_/g, ' ')) : 'Active Goal'}
                </span>
                <span className="font-semibold text-primary tabular-nums">
                  {formatWeight(currentWeightKg, unitSystem)} →{' '}
                  <span className="text-lime">
                    {formatWeight(targetWeightKg, unitSystem)}
                  </span>
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
