import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Moon, Plus, Save, Scale, ShieldCheck, Sun, Target } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Label } from '@/components/ui/input'
import { AchievementBadge } from '@/components/gamification/AchievementBadge'
import { StreakPills } from '@/components/common/StreakPills'
import { EmptyState, ErrorStateCard, SkeletonCard } from '@/components/common/States'
import { useAuth } from '@/features/auth/AuthContext'
import { ApiError } from '@/services/apiClient'
import {
  fitusApi,
  type GoalDto,
  type UpdateProfilePayload,
} from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { MOCK_ACHIEVEMENTS } from '@/data/achievements'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, formatHeight, formatWeight, getInitials } from '@/lib/utils'
import type { UnitSystem } from '@/types'

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Singapore',
]

const GOAL_TYPES: GoalDto['goalType'][] = [
  'WEIGHT_LOSS',
  'WEIGHT_GAIN',
  'MUSCLE_BUILDING',
  'GENERAL_FITNESS',
  'STRENGTH_IMPROVEMENT',
  'MAINTENANCE',
]

const GOAL_STATUSES: GoalDto['status'][] = ['ACTIVE', 'ACHIEVED', 'PAUSED', 'ABANDONED']

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.detail || err.title : fallback
}

export function ProfileSettingsPage({ initialTab = 'profile' }: { initialTab?: 'profile' | 'settings' }) {
  const queryClient = useQueryClient()
  const { user, refreshUser } = useAuth()
  const pushToast = useFitUsStore((s) => s.pushToast)
  const localTheme = useFitUsStore((s) => s.profile.theme)
  const toggleTheme = useFitUsStore((s) => s.toggleTheme)

  const [tab, setTab] = useState<'profile' | 'settings'>(initialTab)
  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const profileQuery = useQuery({
    queryKey: queryKeys.profile.me,
    queryFn: ({ signal }) => fitusApi.profiles.me(signal),
  })

  const weightQuery = useQuery({
    queryKey: queryKeys.profile.weightHistory,
    queryFn: ({ signal }) => fitusApi.profiles.weightHistory(signal),
  })

  const goalsQuery = useQuery({
    queryKey: queryKeys.goals.all,
    queryFn: ({ signal }) => fitusApi.goals.list(signal),
  })

  const profile = profileQuery.data
  const unitSystem: UnitSystem = profile?.preferredUnitSystem ?? 'METRIC'

  const [name, setName] = useState('')
  const [heightCm, setHeightCm] = useState('')
  const [weightKg, setWeightKg] = useState('')
  const [weeklyTarget, setWeeklyTarget] = useState('4')
  const [timezone, setTimezone] = useState('UTC')

  // Weight entry form
  const [entryWeight, setEntryWeight] = useState('')
  const [entryUnit, setEntryUnit] = useState<'KG' | 'LB'>('KG')
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [entryNotes, setEntryNotes] = useState('')

  // Goal creation form
  const [goalType, setGoalType] = useState<GoalDto['goalType']>('MUSCLE_BUILDING')
  const [goalTitle, setGoalTitle] = useState('')
  const [goalTargetWeight, setGoalTargetWeight] = useState('')
  const [goalTargetDate, setGoalTargetDate] = useState('')

  useEffect(() => {
    if (!profile) return
    setName(profile.displayName)
    setHeightCm(profile.heightCm != null ? String(profile.heightCm) : '')
    setWeightKg(profile.currentWeightKg != null ? String(profile.currentWeightKg) : '')
    setWeeklyTarget(String(profile.weeklyWorkoutTarget))
    setTimezone(profile.timezone)
  }, [profile])

  const updateProfileMutation = useMutation({
    mutationFn: (payload: UpdateProfilePayload) => fitusApi.profiles.updateMe(payload),
    onSuccess: async (updated) => {
      queryClient.setQueryData(queryKeys.profile.me, updated)
      await refreshUser()
      pushToast({ title: 'Profile saved', variant: 'lime' })
    },
    onError: (err) => {
      pushToast({
        title: 'Could not update profile',
        description: errorMessage(err, 'Please check your input values.'),
        variant: 'danger',
      })
    },
  })

  const addWeightMutation = useMutation({
    mutationFn: fitusApi.profiles.addWeightEntry,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile.weightHistory }),
        queryClient.invalidateQueries({ queryKey: queryKeys.profile.me }),
      ])
      setEntryWeight('')
      setEntryNotes('')
      pushToast({ title: 'Weight entry recorded', variant: 'lime' })
    },
    onError: (err) => {
      pushToast({
        title: 'Could not log weight',
        description: errorMessage(err, 'Check weight range and date.'),
        variant: 'danger',
      })
    },
  })

  const createGoalMutation = useMutation({
    mutationFn: fitusApi.goals.create,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.goals.all })
      setGoalTitle('')
      setGoalTargetWeight('')
      setGoalTargetDate('')
      pushToast({ title: 'Fitness goal created', variant: 'lime' })
    },
    onError: (err) => {
      pushToast({
        title: 'Could not create goal',
        description: errorMessage(err, 'Check target values and date.'),
        variant: 'danger',
      })
    },
  })

  const updateGoalMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: GoalDto['status'] }) =>
      fitusApi.goals.update(id, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.goals.all })
      pushToast({ title: 'Goal status updated', variant: 'lime' })
    },
    onError: (err) => {
      pushToast({
        title: 'Could not update goal',
        description: errorMessage(err, 'Please try again.'),
        variant: 'danger',
      })
    },
  })

  const featuredBadges = MOCK_ACHIEVEMENTS.filter((a) => a.featured)

  const handleSaveProfile = () => {
    updateProfileMutation.mutate({
      displayName: name.trim() || undefined,
      heightCm: heightCm ? Number(heightCm) : undefined,
      currentWeightKg: weightKg ? Number(weightKg) : undefined,
      weeklyWorkoutTarget: weeklyTarget ? Number(weeklyTarget) : undefined,
      timezone,
    })
  }

  const handleLogWeight = () => {
    const val = Number(entryWeight)
    if (!val) return
    addWeightMutation.mutate({
      weight: val,
      unit: entryUnit,
      recordedDate: entryDate,
      notes: entryNotes.trim() || undefined,
    })
  }

  const handleCreateGoal = () => {
    createGoalMutation.mutate({
      goalType,
      title: goalTitle.trim() || undefined,
      targetWeightKg: goalTargetWeight ? Number(goalTargetWeight) : undefined,
      targetDate: goalTargetDate || undefined,
    })
  }

  if (profileQuery.isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonCard className="h-28" />
        <SkeletonCard className="h-72" />
      </div>
    )
  }

  if (profileQuery.isError || !profile) {
    return (
      <ErrorStateCard
        title="Unable to load profile"
        description={errorMessage(profileQuery.error, 'Ensure the Spring Boot backend is running.')}
        onRetry={() => void profileQuery.refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tab === 'profile' ? 'Profile' : 'Settings'}
        subtitle="Real-time profile, weight history, and fitness goals persisted in PostgreSQL."
      />

      {/* Profile Summary Hero */}
      <Card className="hero-aurora border-border-strong p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-lime to-purple text-2xl font-extrabold text-canvas shadow-glow-purple">
              {getInitials(profile.displayName)}
            </div>
            <div>
              <h2 className="text-xl font-bold text-primary">{profile.displayName}</h2>
              <p className="text-xs text-secondary">{user?.email}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant="lime">Level {user?.currentLevel ?? 1}</Badge>
                {profile.experienceLevel && <Badge variant="purple">{profile.experienceLevel}</Badge>}
                <Badge variant="default">{profile.timezone}</Badge>
              </div>
            </div>
          </div>

          <StreakPills
            dailyStreak={user?.dailyStreakCurrent ?? 0}
            weeklyStreak={user?.weeklyStreakCurrent ?? 0}
          />
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-border-subtle">
        {(['profile', 'settings'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'relative pb-3 text-sm font-semibold capitalize transition-colors',
              tab === t ? 'text-lime' : 'text-secondary hover:text-primary',
            )}
          >
            {t === 'profile' ? 'Profile, Weight & Goals' : 'Preferences & Account'}
            {tab === t && <span className="absolute bottom-0 inset-x-0 h-0.5 rounded-full bg-lime" />}
          </button>
        ))}
      </div>

      {tab === 'profile' ? (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Personal Info &amp; Body Measurements</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label htmlFor="prof-name">Display Name</Label>
                    <Input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="prof-height">
                      Height (cm{profile.heightCm ? ` • ${formatHeight(profile.heightCm, unitSystem)}` : ''})
                    </Label>
                    <Input id="prof-height" type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="prof-weight">
                      Current Weight (kg{profile.currentWeightKg ? ` • ${formatWeight(profile.currentWeightKg, unitSystem)}` : ''})
                    </Label>
                    <Input id="prof-weight" type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="prof-target-wk">Weekly Workout Target (1–7)</Label>
                    <Input
                      id="prof-target-wk"
                      type="number"
                      min="1"
                      max="7"
                      value={weeklyTarget}
                      onChange={(e) => setWeeklyTarget(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="prof-tz">Timezone</Label>
                    <select
                      id="prof-tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                    >
                      {!TIMEZONES.includes(timezone) && <option value={timezone}>{timezone}</option>}
                      {TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>{tz}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    variant="lime"
                    disabled={updateProfileMutation.isPending}
                    onClick={handleSaveProfile}
                  >
                    {updateProfileMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Profile
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Featured Badges (Phase 6 engine deferred) */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Achievement Preview</CardTitle>
                <Link to="/achievements" className="text-xs font-medium text-lime hover:underline">
                  View all
                </Link>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-3">
                {featuredBadges.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-3 text-center"
                  >
                    <AchievementBadge achievement={b} size="sm" />
                    <span className="mt-2 text-[10px] font-bold text-primary line-clamp-1">
                      {b.title}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Weight History (Real API) */}
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scale className="h-4 w-4 text-lime" /> Log Weight Entry
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <Label htmlFor="wh-val">Weight</Label>
                    <Input
                      id="wh-val"
                      type="number"
                      step="0.1"
                      placeholder={entryUnit === 'LB' ? '165.0' : '74.5'}
                      value={entryWeight}
                      onChange={(e) => setEntryWeight(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="wh-unit">Unit</Label>
                    <select
                      id="wh-unit"
                      value={entryUnit}
                      onChange={(e) => setEntryUnit(e.target.value as 'KG' | 'LB')}
                      className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-2.5 text-sm text-primary focus:border-lime focus:outline-none"
                    >
                      <option value="KG">KG</option>
                      <option value="LB">LB</option>
                    </select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="wh-date">Date</Label>
                  <Input id="wh-date" type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="wh-notes">Notes (optional)</Label>
                  <Input id="wh-notes" placeholder="Morning weigh-in" value={entryNotes} onChange={(e) => setEntryNotes(e.target.value)} />
                </div>
                <Button
                  variant="lime"
                  className="w-full"
                  disabled={addWeightMutation.isPending || !entryWeight}
                  onClick={handleLogWeight}
                >
                  {addWeightMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Record Weight
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Weight History</CardTitle>
                <Badge variant="default">Canonical kg stored</Badge>
              </CardHeader>
              <CardContent>
                {weightQuery.isLoading ? (
                  <SkeletonCard className="h-36" />
                ) : weightQuery.isError ? (
                  <ErrorStateCard
                    title="Could not load weight history"
                    onRetry={() => void weightQuery.refetch()}
                  />
                ) : !weightQuery.data || weightQuery.data.length === 0 ? (
                  <EmptyState
                    icon={Scale}
                    title="No weight entries yet"
                    description="Log your first measurement in KG or LB to begin tracking."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[360px] text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-border-subtle text-[10px] uppercase text-muted">
                          <th className="pb-2">Date</th>
                          <th className="pb-2">Weight</th>
                          <th className="pb-2">Source</th>
                          <th className="pb-2">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {weightQuery.data.map((entry) => (
                          <tr key={entry.id}>
                            <td className="py-2.5 text-secondary">{entry.recordedDate}</td>
                            <td className="py-2.5 font-bold text-lime">
                              {formatWeight(entry.weightKg, unitSystem)}
                            </td>
                            <td className="py-2.5 text-muted">{entry.source}</td>
                            <td className="py-2.5 text-secondary truncate max-w-[180px]">
                              {entry.notes ?? '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Fitness Goals (Real API) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-purple-bright" /> Fitness Goals
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-12 items-end rounded-xl border border-border-subtle bg-recessed p-4">
                <div className="sm:col-span-3">
                  <Label htmlFor="goal-type">Type</Label>
                  <select
                    id="goal-type"
                    value={goalType}
                    onChange={(e) => setGoalType(e.target.value as GoalDto['goalType'])}
                    className="flex h-11 w-full rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-primary focus:border-lime focus:outline-none"
                  >
                    {GOAL_TYPES.map((g) => (
                      <option key={g} value={g}>{g.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <Label htmlFor="goal-title">Title (optional)</Label>
                  <Input id="goal-title" placeholder="Lean Bulk 2027" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="goal-weight">Target (kg)</Label>
                  <Input id="goal-weight" type="number" step="0.1" value={goalTargetWeight} onChange={(e) => setGoalTargetWeight(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="goal-date">Target Date</Label>
                  <Input id="goal-date" type="date" value={goalTargetDate} onChange={(e) => setGoalTargetDate(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    variant="purple"
                    className="w-full h-11"
                    disabled={createGoalMutation.isPending}
                    onClick={handleCreateGoal}
                  >
                    {createGoalMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    Add Goal
                  </Button>
                </div>
              </div>

              {goalsQuery.isLoading ? (
                <SkeletonCard className="h-28" />
              ) : goalsQuery.isError ? (
                <ErrorStateCard title="Could not load goals" onRetry={() => void goalsQuery.refetch()} />
              ) : !goalsQuery.data || goalsQuery.data.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title="No fitness goals yet"
                  description="Create your first goal above to track your targets."
                />
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {goalsQuery.data.map((goal) => (
                    <div
                      key={goal.id}
                      className={cn(
                        'rounded-xl border p-4 space-y-2.5',
                        goal.isActive ? 'border-lime/40 bg-lime-soft/20' : 'border-border-subtle bg-recessed',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-primary">
                            {goal.title || goal.goalType.replace(/_/g, ' ')}
                          </p>
                          <p className="text-[11px] text-muted">
                            {goal.goalType.replace(/_/g, ' ')}
                            {goal.targetDate ? ` • Target ${goal.targetDate}` : ''}
                          </p>
                        </div>
                        <Badge variant={goal.isActive ? 'lime' : 'default'}>{goal.status}</Badge>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-secondary tabular-nums">
                          {goal.targetWeightKg != null
                            ? `Target: ${formatWeight(goal.targetWeightKg, unitSystem)}`
                            : 'No weight target set'}
                        </span>
                        <select
                          aria-label={`Change status for ${goal.title || goal.goalType}`}
                          value={goal.status}
                          onChange={(e) =>
                            updateGoalMutation.mutate({
                              id: goal.id,
                              status: e.target.value as GoalDto['status'],
                            })
                          }
                          className="h-8 rounded-lg border border-border-subtle bg-surface px-2 text-[11px] text-primary focus:border-lime focus:outline-none"
                        >
                          {GOAL_STATUSES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Display, Units &amp; Timezone</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <Label>Preferred Unit System</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(['METRIC', 'IMPERIAL'] as UnitSystem[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      disabled={updateProfileMutation.isPending}
                      onClick={() => updateProfileMutation.mutate({ preferredUnitSystem: u })}
                      className={cn(
                        'rounded-xl border py-2.5 text-xs font-semibold transition-colors',
                        unitSystem === u
                          ? 'border-lime bg-lime-soft text-lime'
                          : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                      )}
                    >
                      {u === 'METRIC' ? 'Metric (kg / cm)' : 'Imperial (lb / ft)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-recessed p-3.5">
                <div className="flex items-center gap-2.5">
                  {localTheme === 'dark' ? (
                    <Moon className="h-4 w-4 text-purple-bright" />
                  ) : (
                    <Sun className="h-4 w-4 text-amber-accent" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-primary">Theme Preference</p>
                    <p className="text-[10px] text-muted">
                      Dark is primary; light mode token stub included
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="surface" onClick={toggleTheme}>
                  {localTheme === 'dark' ? 'Dark' : 'Light (Preview)'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Account Security Notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2 rounded-xl border border-border-subtle bg-recessed p-3.5 text-xs text-secondary">
                <ShieldCheck className="h-4 w-4 text-lime shrink-0 mt-0.5" />
                <span>
                  Email verification status:{' '}
                  <strong className={user?.emailVerified ? 'text-lime' : 'text-amber-accent'}>
                    {user?.emailVerified ? 'Verified' : 'Unverified'}
                  </strong>
                  . Access tokens stay strictly in memory; sessions rotate via HttpOnly cookies.
                </span>
              </div>
              <p className="text-[11px] text-muted">
                Notification preference updates and full account export/deletion endpoints are deferred to later hardening phases.
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
