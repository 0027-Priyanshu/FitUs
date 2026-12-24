import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  Copy,
  Dumbbell,
  Edit3,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EmptyState, ErrorStateCard, SkeletonCard } from '@/components/common/States'
import {
  fitusApi,
  type DifficultyApi,
  type PlanExerciseInput,
  type WorkoutDayDto,
  type WorkoutPlanDetailDto,
  type WorkoutPlanSummaryDto,
} from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { WorkoutHistoryTab } from '@/features/workouts/WorkoutHistoryTab'
import { cn, formatWeight } from '@/lib/utils'

const WEEKDAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
]

interface DraftDay {
  name: string
  scheduledWeekday: number | null
  isRestDay: boolean
  notes: string
  exercises: Array<PlanExerciseInput & { exerciseName: string }>
}

function formatDifficulty(d: string): string {
  return d.charAt(0) + d.slice(1).toLowerCase()
}

export function WorkoutsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [tab, setTab] = useState<'planner' | 'history'>('planner')
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)

  // Create plan dialog
  const [createOpen, setCreateOpen] = useState(false)
  const [planName, setPlanName] = useState('')
  const [planDesc, setPlanDesc] = useState('')
  const [planGoalFocus, setPlanGoalFocus] = useState('General Fitness')
  const [planDifficulty, setPlanDifficulty] = useState<DifficultyApi>('INTERMEDIATE')
  const [planIsActive, setPlanIsActive] = useState(true)
  const [draftDays, setDraftDays] = useState<DraftDay[]>([])
  const [activeDraftDayIdx, setActiveDraftDayIdx] = useState(0)
  const [exSearch, setExSearch] = useState('')

  // Edit plan metadata dialog
  const [editTarget, setEditTarget] = useState<WorkoutPlanSummaryDto | null>(null)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editDifficulty, setEditDifficulty] = useState<DifficultyApi>('INTERMEDIATE')
  const [editActive, setEditActive] = useState(false)

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<WorkoutPlanSummaryDto | null>(null)

  // Day schedule dialog
  const [scheduleDayTarget, setScheduleDayTarget] = useState<{
    planId: string
    day: WorkoutDayDto
  } | null>(null)
  const [schedWeekday, setSchedWeekday] = useState<number | ''>('')
  const [schedIsRest, setSchedIsRest] = useState(false)
  const [schedNotes, setSchedNotes] = useState('')

  const plansQuery = useQuery({
    queryKey: queryKeys.workouts.plans(true),
    queryFn: ({ signal }) => fitusApi.workoutPlans.list(true, signal),
  })

  const scheduleQuery = useQuery({
    queryKey: queryKeys.workouts.schedule(),
    queryFn: ({ signal }) => fitusApi.workoutPlans.schedule(undefined, signal),
  })

  const activeSessionQuery = useQuery({
    queryKey: queryKeys.workouts.activeSession,
    queryFn: ({ signal }) => fitusApi.workoutSessions.active(signal),
    retry: false,
  })

  const planDetailQuery = useQuery({
    queryKey: queryKeys.workouts.planDetail(selectedPlanId ?? ''),
    queryFn: ({ signal }) => fitusApi.workoutPlans.get(selectedPlanId!, signal),
    enabled: Boolean(selectedPlanId),
  })

  const catalogQuery = useQuery({
    queryKey: queryKeys.exercises.list({ page: 0, size: 100 }),
    queryFn: ({ signal }) => fitusApi.exercises.list({ page: 0, size: 100 }, signal),
    enabled: createOpen,
    staleTime: 60_000,
  })

  const filteredCatalog = useMemo(() => {
    const list = catalogQuery.data?.items ?? []
    const q = exSearch.trim().toLowerCase()
    if (!q) return list
    return list.filter((e) => e.name.toLowerCase().includes(q))
  }, [catalogQuery.data, exSearch])

  const invalidateWorkouts = () => {
    void queryClient.invalidateQueries({ queryKey: ['workout-plans'] })
    void queryClient.invalidateQueries({ queryKey: ['workouts', 'schedule'] })
  }

  const createPlanMutation = useMutation({
    mutationFn: () =>
      fitusApi.workoutPlans.create({
        name: planName.trim(),
        description: planDesc.trim() || undefined,
        goalFocus: planGoalFocus.trim() || undefined,
        difficulty: planDifficulty,
        daysPerWeek: Math.max(1, draftDays.filter((d) => !d.isRestDay).length),
        isActive: planIsActive,
        days: draftDays.map((d) => ({
          name: d.name.trim() || 'Workout Day',
          scheduledWeekday: d.scheduledWeekday ?? undefined,
          isRestDay: d.isRestDay,
          notes: d.notes.trim() || undefined,
          exercises: d.isRestDay
            ? []
            : d.exercises.map(({ exerciseId, targetSets, targetRepsMin, targetRepsMax, targetWeightKg, restSeconds, notes }) => ({
                exerciseId,
                targetSets,
                targetRepsMin,
                targetRepsMax,
                targetWeightKg,
                restSeconds,
                notes,
              })),
        })),
      }),
    onSuccess: (created) => {
      invalidateWorkouts()
      setCreateOpen(false)
      setSelectedPlanId(created.id)
      pushToast({ title: 'Workout plan created', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to create plan'
      pushToast({ title: 'Create failed', description: msg, variant: 'danger' })
    },
  })

  const updatePlanMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof fitusApi.workoutPlans.update>[1] }) =>
      fitusApi.workoutPlans.update(id, payload),
    onSuccess: () => {
      invalidateWorkouts()
      setEditTarget(null)
      pushToast({ title: 'Workout plan updated', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to update plan'
      pushToast({ title: 'Update failed', description: msg, variant: 'danger' })
    },
  })

  const deletePlanMutation = useMutation({
    mutationFn: (id: string) => fitusApi.workoutPlans.remove(id),
    onSuccess: (_, deletedId) => {
      invalidateWorkouts()
      setDeleteTarget(null)
      if (selectedPlanId === deletedId) setSelectedPlanId(null)
      pushToast({ title: 'Workout plan deleted', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to delete plan'
      pushToast({ title: 'Delete failed', description: msg, variant: 'danger' })
    },
  })

  const clonePlanMutation = useMutation({
    mutationFn: (id: string) => fitusApi.workoutPlans.clone(id),
    onSuccess: (cloned) => {
      invalidateWorkouts()
      setSelectedPlanId(cloned.id)
      pushToast({ title: 'Template cloned to your plans', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to clone template'
      pushToast({ title: 'Clone failed', description: msg, variant: 'danger' })
    },
  })

  const reorderMutation = useMutation({
    mutationFn: ({ planId, dayId, exercises }: { planId: string; dayId: string; exercises: PlanExerciseInput[] }) =>
      fitusApi.workoutPlans.reorderDayExercises(planId, dayId, exercises),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.workouts.planDetail(updated.id), updated)
      invalidateWorkouts()
      pushToast({ title: 'Exercise order saved', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to reorder exercises'
      pushToast({ title: 'Reorder failed', description: msg, variant: 'danger' })
    },
  })

  const updateScheduleMutation = useMutation({
    mutationFn: () =>
      fitusApi.workoutPlans.updateDaySchedule(scheduleDayTarget!.planId, scheduleDayTarget!.day.id, {
        scheduledWeekday: schedWeekday === '' ? null : Number(schedWeekday),
        isRestDay: schedIsRest,
        notes: schedNotes.trim() || undefined,
      }),
    onSuccess: () => {
      invalidateWorkouts()
      setScheduleDayTarget(null)
      pushToast({ title: 'Day schedule updated', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to update schedule'
      pushToast({ title: 'Schedule update failed', description: msg, variant: 'danger' })
    },
  })

  const startSessionMutation = useMutation({
    mutationFn: (payload: { workoutPlanId?: string; workoutDayId?: string; title?: string }) =>
      fitusApi.workoutSessions.start({
        id: crypto.randomUUID(),
        ...payload,
      }),
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.workouts.activeSession })
      navigate(`/workouts/active/${session.id}`)
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Could not start workout session'
      pushToast({ title: 'Cannot start workout', description: msg, variant: 'danger' })
    },
  })

  const openCreateModal = () => {
    setPlanName('')
    setPlanDesc('')
    setPlanGoalFocus('Muscle Building')
    setPlanDifficulty('INTERMEDIATE')
    setPlanIsActive(true)
    setDraftDays([
      { name: 'Day 1 — Full Body', scheduledWeekday: 1, isRestDay: false, notes: '', exercises: [] },
    ])
    setActiveDraftDayIdx(0)
    setExSearch('')
    setCreateOpen(true)
  }

  const openEditModal = (plan: WorkoutPlanSummaryDto) => {
    setEditTarget(plan)
    setEditName(plan.name)
    setEditDesc(plan.description ?? '')
    setEditDifficulty(plan.difficulty)
    setEditActive(plan.isActive)
  }

  const openScheduleModal = (planId: string, day: WorkoutDayDto) => {
    setScheduleDayTarget({ planId, day })
    setSchedWeekday(day.scheduledWeekday ?? '')
    setSchedIsRest(day.isRestDay)
    setSchedNotes(day.notes ?? '')
  }

  const moveExercise = (plan: WorkoutPlanDetailDto, day: WorkoutDayDto, idx: number, direction: -1 | 1) => {
    const nextIdx = idx + direction
    if (nextIdx < 0 || nextIdx >= day.exercises.length) return
    const copy = [...day.exercises]
    const [moved] = copy.splice(idx, 1)
    copy.splice(nextIdx, 0, moved)
    reorderMutation.mutate({
      planId: plan.id,
      dayId: day.id,
      exercises: copy.map((e) => ({
        exerciseId: e.exerciseId,
        targetSets: e.targetSets,
        targetRepsMin: e.targetRepsMin,
        targetRepsMax: e.targetRepsMax,
        targetWeightKg: e.targetWeightKg ?? undefined,
        restSeconds: e.restSeconds,
        notes: e.notes ?? undefined,
      })),
    })
  }

  const plans = plansQuery.data ?? []
  const userPlans = plans.filter((p) => !p.isTemplate)
  const templates = plans.filter((p) => p.isTemplate)
  const schedule = scheduleQuery.data
  const activeSession = activeSessionQuery.data
  const planDetail = planDetailQuery.data
  const currentDraftDay = draftDays[activeDraftDayIdx]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workout Planner"
        subtitle="Manage custom workout plans, configure your weekly split, and launch live sessions."
        actions={
          <Button variant="lime" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Create Plan
          </Button>
        }
      />

      {/* Active / Paused Session Recovery Banner */}
      {activeSession && (
        <Card className="border-lime/40 bg-lime-soft/40 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Badge variant="solidLime">{activeSession.status === 'PAUSED' ? 'PAUSED' : 'IN PROGRESS'}</Badge>
              <span className="text-sm font-bold text-primary">{activeSession.title}</span>
            </div>
            <p className="text-xs text-secondary">
              You have an active workout session ready to resume.
            </p>
          </div>
          <Button variant="lime" size="sm" onClick={() => navigate(`/workouts/active/${activeSession.id}`)}>
            <Play className="h-3.5 w-3.5 fill-current" />
            Resume Session
          </Button>
        </Card>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-border-subtle">
        {(['planner', 'history'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'relative pb-3 text-sm font-semibold transition-colors',
              tab === t ? 'text-lime' : 'text-secondary hover:text-primary',
            )}
          >
            {t === 'planner' ? 'Weekly Schedule & Plans' : 'Workout History'}
            {tab === t && (
              <span className="absolute bottom-0 inset-x-0 h-0.5 rounded-full bg-lime" />
            )}
          </button>
        ))}
      </div>

      {tab === 'planner' ? (
        <div className="space-y-6">
          {/* Weekly Schedule Strip (Phase 4.4) */}
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-lime" />
                <h2 className="text-sm font-semibold">
                  {schedule?.activePlanName ? `${schedule.activePlanName} — This Week` : 'This Week\'s Split'}
                </h2>
              </div>
              <span className="text-xs text-muted">
                {schedule?.activePlanId
                  ? 'Select a plan below to adjust weekday assignments'
                  : 'Activate a plan to populate your weekly calendar'}
              </span>
            </div>

            {scheduleQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {Array.from({ length: 7 }).map((_, i) => (
                  <SkeletonCard key={i} className="h-24" />
                ))}
              </div>
            ) : scheduleQuery.isError ? (
              <ErrorStateCard
                title="Could not load weekly schedule"
                description="Try refreshing your workout schedule."
                onRetry={() => void scheduleQuery.refetch()}
              />
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {(schedule?.days ?? []).map((slot) => (
                  <div
                    key={slot.weekday}
                    className={cn(
                      'rounded-tile border p-3 flex flex-col justify-between gap-2 min-h-[104px]',
                      slot.isToday
                        ? 'border-lime/50 bg-lime-soft/50'
                        : slot.status === 'WORKOUT'
                          ? 'border-border-strong bg-recessed'
                          : 'border-border-subtle bg-recessed/60',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-primary">{slot.dayLabel}</span>
                      {slot.isToday ? (
                        <Badge variant="solidLime" className="px-1.5 py-0 text-[9px]">TODAY</Badge>
                      ) : slot.status === 'REST' ? (
                        <Badge variant="default" className="px-1.5 py-0 text-[9px]">REST</Badge>
                      ) : null}
                    </div>
                    {slot.status === 'WORKOUT' ? (
                      <div>
                        <p className="text-xs font-semibold text-primary line-clamp-2">{slot.workoutDayName}</p>
                        <p className="text-[10px] text-muted mt-0.5 tabular-nums">
                          {slot.exerciseCount} exercises
                        </p>
                      </div>
                    ) : slot.status === 'REST' ? (
                      <p className="text-[11px] text-muted">Planned rest day</p>
                    ) : (
                      <p className="text-[11px] text-muted">Unscheduled</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* User Workout Plans */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-primary">Your Workout Plans</h2>
            {plansQuery.isLoading ? (
              <div className="grid gap-4 md:grid-cols-2">
                <SkeletonCard className="h-44" />
                <SkeletonCard className="h-44" />
              </div>
            ) : plansQuery.isError ? (
              <ErrorStateCard
                title="Could not load workout plans"
                description="Verify that the FitUs backend is running and try again."
                onRetry={() => void plansQuery.refetch()}
              />
            ) : userPlans.length === 0 ? (
              <EmptyState
                icon={Dumbbell}
                title="No custom workout plans yet"
                description="Create your first workout routine or clone a template below to build your weekly schedule."
                actionLabel="Create Plan"
                onAction={openCreateModal}
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {userPlans.map((plan) => (
                  <Card
                    key={plan.id}
                    hover
                    className={cn(
                      'flex flex-col justify-between transition-colors',
                      selectedPlanId === plan.id && 'border-lime/50',
                    )}
                  >
                    <CardHeader>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle>{plan.name}</CardTitle>
                          {plan.isActive && <Badge variant="solidLime">Active</Badge>}
                          <Badge variant="purple">{formatDifficulty(plan.difficulty)}</Badge>
                        </div>
                        <p className="text-xs text-secondary">{plan.description || 'Custom FitUs workout plan.'}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditModal(plan)}
                          aria-label={`Edit ${plan.name}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(plan)}
                          aria-label={`Delete ${plan.name}`}
                          className="text-secondary hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      <div className="flex flex-wrap items-center gap-4 text-xs text-secondary tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-lime" /> {plan.daysPerWeek} days/wk
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Dumbbell className="h-3.5 w-3.5 text-purple-bright" /> {plan.exerciseCount} exercises
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <Button
                          size="sm"
                          variant={selectedPlanId === plan.id ? 'purple' : 'surface'}
                          onClick={() =>
                            setSelectedPlanId((prev) => (prev === plan.id ? null : plan.id))
                          }
                        >
                          {selectedPlanId === plan.id ? 'Hide Days' : 'Manage Days & Order'}
                        </Button>
                        {!plan.isActive && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={updatePlanMutation.isPending}
                            onClick={() =>
                              updatePlanMutation.mutate({ id: plan.id, payload: { isActive: true } })
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                            Set Active
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Selected Plan Detail & Reordering Panel */}
          {selectedPlanId && (
            <Card className="p-5 space-y-4 border-lime/30">
              {planDetailQuery.isLoading ? (
                <SkeletonCard className="h-40" />
              ) : planDetailQuery.isError || !planDetail ? (
                <ErrorStateCard
                  title="Could not load plan details"
                  onRetry={() => void planDetailQuery.refetch()}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                    <div>
                      <h3 className="text-base font-bold text-primary">{planDetail.name}</h3>
                      <p className="text-xs text-secondary">
                        Reorder exercises, adjust weekday assignments, or start a workout day.
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedPlanId(null)}>
                      Close
                    </Button>
                  </div>

                  <div className="space-y-4">
                    {planDetail.days.map((day) => {
                      const weekdayLabel =
                        WEEKDAYS.find((w) => w.value === day.scheduledWeekday)?.label ?? 'Unscheduled'
                      return (
                        <div
                          key={day.id}
                          className="rounded-xl border border-border-subtle bg-recessed p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-bold text-primary">{day.name}</h4>
                              <Badge variant="default">{weekdayLabel}</Badge>
                              {day.isRestDay && <Badge variant="purple">Rest Day</Badge>}
                            </div>
                            <div className="flex items-center gap-2">
                              {!planDetail.isTemplate && (
                                <Button
                                  size="sm"
                                  variant="surface"
                                  onClick={() => openScheduleModal(planDetail.id, day)}
                                >
                                  <Calendar className="h-3.5 w-3.5" />
                                  Schedule
                                </Button>
                              )}
                              {!day.isRestDay && !planDetail.isTemplate && (
                                <Button
                                  size="sm"
                                  variant="lime"
                                  disabled={startSessionMutation.isPending}
                                  onClick={() =>
                                    startSessionMutation.mutate({
                                      workoutPlanId: planDetail.id,
                                      workoutDayId: day.id,
                                      title: day.name,
                                    })
                                  }
                                >
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                  Start Day
                                </Button>
                              )}
                            </div>
                          </div>

                          {day.isRestDay ? (
                            <p className="text-xs text-muted">Recovery &amp; mobility day.</p>
                          ) : day.exercises.length === 0 ? (
                            <p className="text-xs text-muted">No exercises in this day yet.</p>
                          ) : (
                            <div className="space-y-1.5">
                              {day.exercises.map((ex, idx) => (
                                <div
                                  key={ex.id}
                                  className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-primary truncate">
                                      {idx + 1}. {ex.exerciseName}
                                    </p>
                                    <p className="text-[11px] text-muted tabular-nums">
                                      {ex.targetSets} × {ex.targetRepsMin}–{ex.targetRepsMax} reps • {ex.restSeconds}s rest
                                      {ex.targetWeightKg != null ? ` • ${formatWeight(ex.targetWeightKg, unitSystem)}` : ''}
                                    </p>
                                  </div>
                                  {!planDetail.isTemplate && (
                                    <div className="flex items-center gap-1 shrink-0">
                                      <Button
                                        size="icon-sm"
                                        variant="ghost"
                                        disabled={idx === 0 || reorderMutation.isPending}
                                        aria-label={`Move ${ex.exerciseName} up`}
                                        onClick={() => moveExercise(planDetail, day, idx, -1)}
                                      >
                                        <ArrowUp className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button
                                        size="icon-sm"
                                        variant="ghost"
                                        disabled={idx >= day.exercises.length - 1 || reorderMutation.isPending}
                                        aria-label={`Move ${ex.exerciseName} down`}
                                        onClick={() => moveExercise(planDetail, day, idx, 1)}
                                      >
                                        <ArrowDown className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </Card>
          )}

          {/* System Templates */}
          {templates.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-purple-bright" />
                <h2 className="text-sm font-semibold text-primary">Starter Templates</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {templates.map((tpl) => (
                  <Card key={tpl.id} className="p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-primary">{tpl.name}</h3>
                        <Badge variant="default">Template</Badge>
                      </div>
                      <p className="mt-1 text-xs text-secondary">{tpl.description}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted tabular-nums">
                        {tpl.daysPerWeek} days/wk • {tpl.exerciseCount} exercises
                      </span>
                      <Button
                        size="sm"
                        variant="purple"
                        disabled={clonePlanMutation.isPending}
                        onClick={() => clonePlanMutation.mutate(tpl.id)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Clone Plan
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <WorkoutHistoryTab plans={plans} />
      )}

      {/* Create Workout Plan Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Workout Plan</DialogTitle>
            <DialogDescription>
              Build a custom weekly split using exercises from your live FitUs library.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cp-name">Plan Name *</Label>
                <Input
                  id="cp-name"
                  placeholder="e.g., Upper / Lower Split"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="cp-diff">Difficulty</Label>
                <select
                  id="cp-diff"
                  value={planDifficulty}
                  onChange={(e) => setPlanDifficulty(e.target.value as DifficultyApi)}
                  className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                >
                  <option value="BEGINNER">Beginner</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cp-focus">Goal Focus</Label>
                <Input
                  id="cp-focus"
                  placeholder="e.g., Strength, Hypertrophy"
                  value={planGoalFocus}
                  onChange={(e) => setPlanGoalFocus(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2 self-end h-11 text-xs font-medium text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={planIsActive}
                  onChange={(e) => setPlanIsActive(e.target.checked)}
                  className="h-4 w-4 accent-lime"
                />
                Set as my active weekly plan
              </label>
            </div>

            <div>
              <Label htmlFor="cp-desc">Description</Label>
              <Textarea
                id="cp-desc"
                rows={2}
                placeholder="Notes on progression or focus..."
                value={planDesc}
                onChange={(e) => setPlanDesc(e.target.value)}
              />
            </div>

            {/* Day tabs */}
            <div className="space-y-3 rounded-xl border border-border-subtle bg-recessed/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {draftDays.map((d, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveDraftDayIdx(i)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors',
                        activeDraftDayIdx === i
                          ? 'border-lime bg-lime text-lime-ink'
                          : 'border-border-subtle bg-surface text-secondary hover:text-primary',
                      )}
                    >
                      {d.name || `Day ${i + 1}`}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="surface"
                  onClick={() => {
                    const nextIdx = draftDays.length
                    setDraftDays((prev) => [
                      ...prev,
                      {
                        name: `Day ${nextIdx + 1}`,
                        scheduledWeekday: null,
                        isRestDay: false,
                        notes: '',
                        exercises: [],
                      },
                    ])
                    setActiveDraftDayIdx(nextIdx)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Day
                </Button>
              </div>

              {currentDraftDay && (
                <div className="space-y-3 border-t border-border-subtle pt-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="cd-name">Day Name</Label>
                      <Input
                        id="cd-name"
                        value={currentDraftDay.name}
                        onChange={(e) =>
                          setDraftDays((prev) =>
                            prev.map((d, i) => (i === activeDraftDayIdx ? { ...d, name: e.target.value } : d)),
                          )
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="cd-wd">Weekday</Label>
                      <select
                        id="cd-wd"
                        value={currentDraftDay.scheduledWeekday ?? ''}
                        onChange={(e) =>
                          setDraftDays((prev) =>
                            prev.map((d, i) =>
                              i === activeDraftDayIdx
                                ? { ...d, scheduledWeekday: e.target.value ? Number(e.target.value) : null }
                                : d,
                            ),
                          )
                        }
                        className="flex h-11 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm text-primary focus:border-lime focus:outline-none"
                      >
                        <option value="">Unscheduled</option>
                        {WEEKDAYS.map((w) => (
                          <option key={w.value} value={w.value}>{w.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-end justify-between h-11 gap-2">
                      <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={currentDraftDay.isRestDay}
                          onChange={(e) =>
                            setDraftDays((prev) =>
                              prev.map((d, i) =>
                                i === activeDraftDayIdx ? { ...d, isRestDay: e.target.checked } : d,
                              ),
                            )
                          }
                          className="h-4 w-4 accent-lime"
                        />
                        Rest day
                      </label>
                      {draftDays.length > 1 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-danger hover:bg-danger/10"
                          onClick={() => {
                            setDraftDays((prev) => prev.filter((_, i) => i !== activeDraftDayIdx))
                            setActiveDraftDayIdx(0)
                          }}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>

                  {!currentDraftDay.isRestDay && (
                    <>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {currentDraftDay.exercises.map((ex, eIdx) => (
                          <div
                            key={`${ex.exerciseId}-${eIdx}`}
                            className="grid grid-cols-12 items-center gap-2 rounded-lg border border-border-subtle bg-surface p-2 text-xs"
                          >
                            <span className="col-span-12 sm:col-span-4 font-semibold truncate">{ex.exerciseName}</span>
                            <Input
                              type="number"
                              min={1}
                              aria-label="Sets"
                              className="col-span-3 sm:col-span-2 h-8 px-2 text-xs"
                              value={ex.targetSets}
                              onChange={(e) =>
                                setDraftDays((prev) =>
                                  prev.map((d, i) =>
                                    i === activeDraftDayIdx
                                      ? {
                                          ...d,
                                          exercises: d.exercises.map((item, j) =>
                                            j === eIdx ? { ...item, targetSets: Number(e.target.value) || 1 } : item,
                                          ),
                                        }
                                      : d,
                                  ),
                                )
                              }
                            />
                            <Input
                              type="number"
                              min={1}
                              aria-label="Min reps"
                              className="col-span-3 sm:col-span-2 h-8 px-2 text-xs"
                              value={ex.targetRepsMin}
                              onChange={(e) =>
                                setDraftDays((prev) =>
                                  prev.map((d, i) =>
                                    i === activeDraftDayIdx
                                      ? {
                                          ...d,
                                          exercises: d.exercises.map((item, j) =>
                                            j === eIdx ? { ...item, targetRepsMin: Number(e.target.value) || 1 } : item,
                                          ),
                                        }
                                      : d,
                                  ),
                                )
                              }
                            />
                            <Input
                              type="number"
                              min={1}
                              aria-label="Max reps"
                              className="col-span-3 sm:col-span-2 h-8 px-2 text-xs"
                              value={ex.targetRepsMax}
                              onChange={(e) =>
                                setDraftDays((prev) =>
                                  prev.map((d, i) =>
                                    i === activeDraftDayIdx
                                      ? {
                                          ...d,
                                          exercises: d.exercises.map((item, j) =>
                                            j === eIdx ? { ...item, targetRepsMax: Number(e.target.value) || 1 } : item,
                                          ),
                                        }
                                      : d,
                                  ),
                                )
                              }
                            />
                            <button
                              type="button"
                              aria-label="Remove exercise"
                              onClick={() =>
                                setDraftDays((prev) =>
                                  prev.map((d, i) =>
                                    i === activeDraftDayIdx
                                      ? { ...d, exercises: d.exercises.filter((_, j) => j !== eIdx) }
                                      : d,
                                  ),
                                )
                              }
                              className="col-span-3 sm:col-span-2 flex justify-end text-secondary hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                          <Input
                            placeholder="Search exercise library to add..."
                            value={exSearch}
                            onChange={(e) => setExSearch(e.target.value)}
                            className="h-9 pl-8 text-xs"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                          {catalogQuery.isLoading ? (
                            <span className="text-xs text-muted">Loading exercise library...</span>
                          ) : (
                            filteredCatalog.slice(0, 40).map((ex) => {
                              const added = currentDraftDay.exercises.some((s) => s.exerciseId === ex.id)
                              return (
                                <button
                                  key={ex.id}
                                  type="button"
                                  disabled={added}
                                  onClick={() =>
                                    setDraftDays((prev) =>
                                      prev.map((d, i) =>
                                        i === activeDraftDayIdx
                                          ? {
                                              ...d,
                                              exercises: [
                                                ...d.exercises,
                                                {
                                                  exerciseId: ex.id,
                                                  exerciseName: ex.name,
                                                  targetSets: 3,
                                                  targetRepsMin: 8,
                                                  targetRepsMax: 12,
                                                  restSeconds: 90,
                                                },
                                              ],
                                            }
                                          : d,
                                      ),
                                    )
                                  }
                                  className={cn(
                                    'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                                    added
                                      ? 'border-lime/25 bg-lime-soft text-lime opacity-70'
                                      : 'border-border-subtle bg-surface text-secondary hover:border-lime/50 hover:text-primary',
                                  )}
                                >
                                  {added ? '✓ ' : '+ '}
                                  {ex.name}
                                </button>
                              )
                            })
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button
                variant="lime"
                disabled={!planName.trim() || createPlanMutation.isPending}
                onClick={() => createPlanMutation.mutate()}
              >
                {createPlanMutation.isPending ? 'Creating...' : 'Create Plan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Plan Metadata Dialog */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Plan Metadata</DialogTitle>
            <DialogDescription>Update plan name, difficulty, or active status.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="ep-name">Name</Label>
              <Input id="ep-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ep-desc">Description</Label>
              <Textarea id="ep-desc" rows={2} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ep-diff">Difficulty</Label>
              <select
                id="ep-diff"
                value={editDifficulty}
                onChange={(e) => setEditDifficulty(e.target.value as DifficultyApi)}
                className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
              >
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="h-4 w-4 accent-lime"
              />
              Active weekly plan
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditTarget(null)}>Cancel</Button>
              <Button
                variant="lime"
                disabled={!editName.trim() || updatePlanMutation.isPending}
                onClick={() =>
                  editTarget &&
                  updatePlanMutation.mutate({
                    id: editTarget.id,
                    payload: {
                      name: editName.trim(),
                      description: editDesc.trim() || undefined,
                      difficulty: editDifficulty,
                      isActive: editActive,
                    },
                  })
                }
              >
                {updatePlanMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Schedule Day Dialog */}
      <Dialog open={Boolean(scheduleDayTarget)} onOpenChange={(o) => !o && setScheduleDayTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule {scheduleDayTarget?.day.name}</DialogTitle>
            <DialogDescription>
              Assign a recurring weekday or mark this day as a rest day.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="sd-weekday">Weekday</Label>
              <select
                id="sd-weekday"
                value={schedWeekday}
                onChange={(e) => setSchedWeekday(e.target.value ? Number(e.target.value) : '')}
                className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
              >
                <option value="">Unscheduled</option>
                {WEEKDAYS.map((w) => (
                  <option key={w.value} value={w.value}>{w.label}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={schedIsRest}
                onChange={(e) => setSchedIsRest(e.target.checked)}
                className="h-4 w-4 accent-lime"
              />
              Mark as planned rest day
            </label>
            <div>
              <Label htmlFor="sd-notes">Notes</Label>
              <Input id="sd-notes" value={schedNotes} onChange={(e) => setSchedNotes(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setScheduleDayTarget(null)}>Cancel</Button>
              <Button
                variant="lime"
                disabled={updateScheduleMutation.isPending}
                onClick={() => updateScheduleMutation.mutate()}
              >
                {updateScheduleMutation.isPending ? 'Saving...' : 'Save Schedule'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Plan Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Workout Plan?</DialogTitle>
            <DialogDescription>
              &ldquo;{deleteTarget?.name}&rdquo; will be soft-deleted from your planner. Past workout sessions remain preserved.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="surface"
              disabled={deletePlanMutation.isPending}
              onClick={() => deleteTarget && deletePlanMutation.mutate(deleteTarget.id)}
              className="border-danger/40 text-danger hover:bg-danger/10"
            >
              {deletePlanMutation.isPending ? 'Deleting...' : 'Delete Plan'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
