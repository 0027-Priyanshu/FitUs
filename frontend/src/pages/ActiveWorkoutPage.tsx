import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  CloudOff,
  Flame,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SkipForward,
  Timer,
  Trash2,
  Trophy,
  XCircle,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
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
import { ErrorStateCard, SkeletonCard } from '@/components/common/States'
import {
  fitusApi,
  type SetTypeApi,
  type UpsertWorkoutSetPayload,
  type WorkoutSessionDetailDto,
  type WorkoutSetDto,
} from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import {
  clearSessionDrafts,
  listPendingSets,
  removePendingSet,
  savePendingSet,
} from '@/lib/workoutDraftDb'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, formatDuration } from '@/lib/utils'

const SET_TYPES: SetTypeApi[] = ['WARMUP', 'WORKING', 'DROPSET', 'FAILURE']

interface ExerciseGroup {
  key: string
  exerciseId: string | null
  exerciseName: string
  sets: WorkoutSetDto[]
}

function computeElapsedSeconds(session: WorkoutSessionDetailDto): number {
  const startMs = new Date(session.startedAt).getTime()
  const endMs =
    session.status === 'PAUSED' && session.pausedAt
      ? new Date(session.pausedAt).getTime()
      : session.status === 'COMPLETED' && session.completedAt
        ? new Date(session.completedAt).getTime()
        : Date.now()
  if (session.status === 'COMPLETED' && session.durationSeconds > 0) {
    return session.durationSeconds
  }
  return Math.max(0, Math.floor((endMs - startMs) / 1000) - session.totalPausedSeconds)
}

export function ActiveWorkoutPage() {
  const { sessionId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [localSets, setLocalSets] = useState<WorkoutSetDto[]>([])
  const [elapsedSec, setElapsedSec] = useState(0)
  const [pendingCount, setPendingCount] = useState(0)
  const [syncing, setSyncing] = useState(false)

  // Timestamp-based Rest Timer (stays accurate even if tab is backgrounded)
  const [restEndAt, setRestEndAt] = useState<number | null>(null)
  const [restRemaining, setRestRemaining] = useState(0)
  const [restPaused, setRestPaused] = useState(false)

  // Dialogs
  const [finishOpen, setFinishOpen] = useState(false)
  const [abandonOpen, setAbandonOpen] = useState(false)
  const [finishNotes, setFinishNotes] = useState('')
  const [finishRating, setFinishRating] = useState<number>(4)
  const [completedSummary, setCompletedSummary] = useState<WorkoutSessionDetailDto | null>(null)

  const sessionQuery = useQuery({
    queryKey: queryKeys.workouts.sessionDetail(sessionId),
    queryFn: ({ signal }) => fitusApi.workoutSessions.get(sessionId, signal),
    enabled: Boolean(sessionId),
    retry: 1,
  })

  const session = completedSummary ?? sessionQuery.data

  useEffect(() => {
    if (sessionQuery.data) {
      setLocalSets(sessionQuery.data.sets)
      setElapsedSec(computeElapsedSeconds(sessionQuery.data))
      if (sessionQuery.data.status === 'COMPLETED') {
        setCompletedSummary(sessionQuery.data)
      }
    }
  }, [sessionQuery.data])

  // Refresh pending count from IndexedDB
  const refreshPendingCount = useCallback(async () => {
    if (!sessionId) return
    const items = await listPendingSets(sessionId)
    setPendingCount(items.length)
  }, [sessionId])

  // Flush queued offline set mutations to backend
  const flushPendingSets = useCallback(async () => {
    if (!sessionId || syncing) return
    const items = await listPendingSets(sessionId)
    if (items.length === 0) {
      setPendingCount(0)
      return
    }
    setSyncing(true)
    let synced = 0
    for (const item of items) {
      try {
        const saved = await fitusApi.workoutSessions.upsertSet(sessionId, item.setId, item.payload)
        await removePendingSet(sessionId, item.setId)
        setLocalSets((prev) => {
          const exists = prev.some((s) => s.id === saved.id)
          if (exists) return prev.map((s) => (s.id === saved.id ? saved : s))
          return [...prev, saved]
        })
        synced += 1
      } catch {
        // Leave unsynced items in IndexedDB for retry
        break
      }
    }
    await refreshPendingCount()
    setSyncing(false)
    if (synced > 0) {
      pushToast({ title: `Synced ${synced} offline set${synced > 1 ? 's' : ''}`, variant: 'lime' })
    }
  }, [sessionId, syncing, refreshPendingCount, pushToast])

  useEffect(() => {
    void refreshPendingCount()
    const onOnline = () => {
      void flushPendingSets()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [refreshPendingCount, flushPendingSets])

  // Live timer tick
  useEffect(() => {
    const id = window.setInterval(() => {
      if (session && session.status === 'IN_PROGRESS') {
        setElapsedSec(computeElapsedSeconds(session))
      }
      if (restEndAt && !restPaused) {
        const left = Math.max(0, Math.ceil((restEndAt - Date.now()) / 1000))
        setRestRemaining(left)
        if (left === 0) setRestEndAt(null)
      }
    }, 500)
    return () => window.clearInterval(id)
  }, [session, restEndAt, restPaused])

  const exerciseGroups = useMemo<ExerciseGroup[]>(() => {
    const map = new Map<string, ExerciseGroup>()
    for (const s of localSets) {
      const key = s.exerciseId ?? s.exerciseNameSnapshot
      const existing = map.get(key)
      if (existing) {
        existing.sets.push(s)
      } else {
        map.set(key, {
          key,
          exerciseId: s.exerciseId,
          exerciseName: s.exerciseNameSnapshot,
          sets: [s],
        })
      }
    }
    return Array.from(map.values()).map((g) => ({
      ...g,
      sets: [...g.sets].sort((a, b) => a.setOrder - b.setOrder),
    }))
  }, [localSets])

  const totalSets = localSets.length
  const completedSets = localSets.filter((s) => s.isCompleted).length
  const liveVolumeKg = localSets
    .filter((s) => s.isCompleted && s.setType !== 'WARMUP')
    .reduce((sum, s) => sum + (s.weightKg ?? 0) * (s.reps ?? 0), 0)

  const startRest = (seconds = 90) => {
    setRestPaused(false)
    setRestRemaining(seconds)
    setRestEndAt(Date.now() + seconds * 1000)
  }

  const persistSet = async (setRow: WorkoutSetDto) => {
    if (!setRow.exerciseId || !sessionId) return
    const payload: UpsertWorkoutSetPayload = {
      exerciseId: setRow.exerciseId,
      setOrder: setRow.setOrder,
      setType: setRow.setType,
      reps: setRow.reps ?? undefined,
      weightKg: setRow.weightKg ?? undefined,
      durationSeconds: setRow.durationSeconds ?? undefined,
      distanceMeters: setRow.distanceMeters ?? undefined,
      rpe: setRow.rpe ?? undefined,
      isCompleted: setRow.isCompleted,
      notes: setRow.notes ?? undefined,
    }
    await savePendingSet(sessionId, setRow.id, payload)
    await refreshPendingCount()
    try {
      const saved = await fitusApi.workoutSessions.upsertSet(sessionId, setRow.id, payload)
      await removePendingSet(sessionId, setRow.id)
      setLocalSets((prev) => prev.map((s) => (s.id === saved.id ? saved : s)))
      await refreshPendingCount()
    } catch {
      pushToast({
        title: 'Saved offline draft',
        description: 'This set is queued in IndexedDB and will sync when back online.',
        variant: 'default',
      })
    }
  }

  const updateLocalSet = (
    setId: string,
    patch: Partial<WorkoutSetDto>,
    syncImmediately = false,
  ) => {
    let updated: WorkoutSetDto | null = null
    setLocalSets((prev) =>
      prev.map((s) => {
        if (s.id !== setId) return s
        updated = { ...s, ...patch }
        return updated
      }),
    )
    if (syncImmediately && updated) {
      void persistSet(updated)
    }
  }

  const toggleSetComplete = (setRow: WorkoutSetDto) => {
    const nextCompleted = !setRow.isCompleted
    const updated: WorkoutSetDto = {
      ...setRow,
      isCompleted: nextCompleted,
      completedAt: nextCompleted ? new Date().toISOString() : null,
    }
    setLocalSets((prev) => prev.map((s) => (s.id === setRow.id ? updated : s)))
    void persistSet(updated)
    if (nextCompleted) {
      startRest(90)
    }
  }

  const addSetToGroup = (group: ExerciseGroup) => {
    if (!group.exerciseId) return
    const last = group.sets[group.sets.length - 1]
    const newSet: WorkoutSetDto = {
      id: crypto.randomUUID(),
      exerciseId: group.exerciseId,
      exerciseNameSnapshot: group.exerciseName,
      setOrder: group.sets.length + 1,
      setType: last?.setType ?? 'WORKING',
      reps: last?.reps ?? 10,
      weightKg: last?.weightKg ?? 0,
      durationSeconds: last?.durationSeconds ?? null,
      distanceMeters: last?.distanceMeters ?? null,
      rpe: last?.rpe ?? 8,
      isCompleted: false,
      completedAt: null,
      notes: null,
    }
    setLocalSets((prev) => [...prev, newSet])
    void persistSet(newSet)
  }

  const deleteSetMutation = useMutation({
    mutationFn: (setId: string) => fitusApi.workoutSessions.deleteSet(sessionId, setId),
    onSuccess: async (_, setId) => {
      await removePendingSet(sessionId, setId)
      setLocalSets((prev) => prev.filter((s) => s.id !== setId))
      await refreshPendingCount()
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to delete set'
      pushToast({ title: 'Delete failed', description: msg, variant: 'danger' })
    },
  })

  const pauseMutation = useMutation({
    mutationFn: () => fitusApi.workoutSessions.pause(sessionId),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.workouts.sessionDetail(sessionId), updated)
      void queryClient.invalidateQueries({ queryKey: queryKeys.workouts.activeSession })
      pushToast({ title: 'Session paused', variant: 'default' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Could not pause session'
      pushToast({ title: 'Pause failed', description: msg, variant: 'danger' })
    },
  })

  const resumeMutation = useMutation({
    mutationFn: () => fitusApi.workoutSessions.resume(sessionId),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.workouts.sessionDetail(sessionId), updated)
      void queryClient.invalidateQueries({ queryKey: queryKeys.workouts.activeSession })
      pushToast({ title: 'Session resumed', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Could not resume session'
      pushToast({ title: 'Resume failed', description: msg, variant: 'danger' })
    },
  })

  const abandonMutation = useMutation({
    mutationFn: () => fitusApi.workoutSessions.abandon(sessionId),
    onSuccess: async () => {
      await clearSessionDrafts(sessionId)
      void queryClient.invalidateQueries({ queryKey: queryKeys.workouts.activeSession })
      pushToast({ title: 'Session abandoned', variant: 'default' })
      navigate('/workouts', { replace: true })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Could not abandon session'
      pushToast({ title: 'Abandon failed', description: msg, variant: 'danger' })
    },
  })

  const completeMutation = useMutation({
    mutationFn: async () => {
      await flushPendingSets()
      return fitusApi.workoutSessions.complete(sessionId, {
        notes: finishNotes.trim() || undefined,
        rating: finishRating,
      })
    },
    onSuccess: async (done) => {
      await clearSessionDrafts(sessionId)
      await refreshPendingCount()
      setCompletedSummary(done)
      setFinishOpen(false)
      void queryClient.invalidateQueries({ queryKey: queryKeys.workouts.activeSession })
      queryClient.setQueryData(queryKeys.workouts.sessionDetail(sessionId), done)
      pushToast({ title: 'Workout completed!', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Log at least one completed set before finishing.'
      pushToast({ title: 'Cannot complete workout', description: msg, variant: 'danger' })
    },
  })

  const adjustRest = (delta: number) => {
    const next = Math.max(0, restRemaining + delta)
    setRestRemaining(next)
    setRestEndAt(next > 0 && !restPaused ? Date.now() + next * 1000 : null)
  }

  if (sessionQuery.isLoading) {
    return (
      <div className="min-h-screen bg-canvas p-6 max-w-4xl mx-auto space-y-4">
        <SkeletonCard className="h-16" />
        <SkeletonCard className="h-64" />
        <SkeletonCard className="h-64" />
      </div>
    )
  }

  if (sessionQuery.isError || !session) {
    return (
      <div className="min-h-screen bg-canvas p-6 max-w-xl mx-auto flex flex-col justify-center gap-4">
        <ErrorStateCard
          title="Workout session not found"
          description="This session may have been abandoned or does not exist."
          onRetry={() => void sessionQuery.refetch()}
        />
        <div className="text-center">
          <Button variant="lime" onClick={() => navigate('/workouts')}>
            Back to Workouts
          </Button>
        </div>
      </div>
    )
  }

  // Completion Summary View (Phase 4.6)
  if (session.status === 'COMPLETED') {
    return (
      <div className="min-h-screen bg-canvas text-primary flex items-center justify-center p-4">
        <Card className="max-w-lg w-full p-6 sm:p-8 text-center space-y-5 border-lime/40">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-soft text-lime">
            <Trophy className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <Badge variant="solidLime">Workout Completed</Badge>
            <h1 className="text-2xl font-extrabold tracking-tight">{session.title}</h1>
            <p className="text-xs text-secondary">
              Saved to PostgreSQL. Achievements and XP calculations process in Phase 6.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 tabular-nums">
            <div className="rounded-xl border border-border-subtle bg-recessed p-3">
              <p className="text-lg font-extrabold text-lime">{formatDuration(session.durationSeconds)}</p>
              <p className="text-[10px] text-muted">Duration</p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-recessed p-3">
              <p className="text-lg font-extrabold text-primary">{Math.round(session.totalVolumeKg)} kg</p>
              <p className="text-[10px] text-muted">Working Vol.</p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-recessed p-3">
              <p className="text-lg font-extrabold text-purple-bright">
                {session.estimatedCaloriesKcal != null ? `~${Math.round(session.estimatedCaloriesKcal)}` : '—'}
              </p>
              <p className="text-[10px] text-muted flex items-center justify-center gap-0.5">
                <Flame className="h-2.5 w-2.5" /> Est. kcal
              </p>
            </div>
          </div>

          {session.notes && (
            <p className="rounded-xl border border-border-subtle bg-recessed p-3 text-xs text-secondary text-left">
              {session.notes}
            </p>
          )}

          <div className="flex justify-center gap-3 pt-2">
            <Button variant="surface" onClick={() => navigate('/dashboard')}>
              Dashboard
            </Button>
            <Button variant="lime" onClick={() => navigate('/workouts')}>
              Back to Workouts
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  const isPaused = session.status === 'PAUSED'

  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-2 px-4">
          <Link
            to="/workouts"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Workouts</span>
          </Link>

          <div className="text-center min-w-0">
            <div className="flex items-center justify-center gap-1.5">
              <p className="text-xs font-bold text-primary truncate">{session.title}</p>
              {isPaused && <Badge variant="purple" className="text-[9px] px-1.5 py-0">PAUSED</Badge>}
            </div>
            <p className="text-[11px] font-semibold text-lime tabular-nums">
              {formatDuration(elapsedSec)} • {completedSets}/{totalSets} sets • {Math.round(liveVolumeKg)} kg
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {isPaused ? (
              <Button
                size="sm"
                variant="purple"
                disabled={resumeMutation.isPending}
                onClick={() => resumeMutation.mutate()}
                aria-label="Resume workout session"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span className="hidden sm:inline">Resume</span>
              </Button>
            ) : (
              <Button
                size="sm"
                variant="surface"
                disabled={pauseMutation.isPending}
                onClick={() => pauseMutation.mutate()}
                aria-label="Pause workout session"
              >
                <Pause className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Pause</span>
              </Button>
            )}
            <Button size="sm" variant="lime" onClick={() => setFinishOpen(true)}>
              Finish
            </Button>
          </div>
        </div>
        <div className="h-1 w-full bg-elevated">
          <div
            className="h-full bg-lime transition-all duration-300"
            style={{ width: `${totalSets ? (completedSets / totalSets) * 100 : 0}%` }}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 pb-32 space-y-5">
        {/* Offline Draft Sync Pill */}
        {pendingCount > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-accent/35 bg-amber-accent/10 px-4 py-2.5 text-xs">
            <span className="flex items-center gap-2 text-amber-accent font-semibold">
              <CloudOff className="h-4 w-4" />
              Pending Sync ({pendingCount} set{pendingCount > 1 ? 's' : ''} saved in offline draft)
            </span>
            <Button
              size="sm"
              variant="surface"
              disabled={syncing}
              onClick={() => void flushPendingSets()}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
              Retry Sync
            </Button>
          </div>
        )}

        {isPaused && (
          <div className="rounded-xl border border-purple/35 bg-purple-soft/40 px-4 py-3 text-xs text-secondary flex items-center justify-between gap-3">
            <span>This workout session is paused. Timer duration excludes paused time.</span>
            <Button size="sm" variant="purple" onClick={() => resumeMutation.mutate()}>
              Resume
            </Button>
          </div>
        )}

        {exerciseGroups.length === 0 ? (
          <Card className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-primary">No exercises in this session yet</p>
            <p className="text-xs text-muted">
              Start a workout day from the Workout Planner to pre-populate planned exercises and sets.
            </p>
          </Card>
        ) : (
          exerciseGroups.map((group) => (
            <Card key={group.key} className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-primary">{group.exerciseName}</h2>
                <Button size="sm" variant="surface" onClick={() => addSetToGroup(group)}>
                  <Plus className="h-3.5 w-3.5" /> Add Set
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider text-muted">
                      <th className="pb-2 font-medium w-10">#</th>
                      <th className="pb-2 font-medium w-28">Type</th>
                      <th className="pb-2 font-medium w-24">Weight (kg)</th>
                      <th className="pb-2 font-medium w-20">Reps</th>
                      <th className="pb-2 font-medium w-20">RPE</th>
                      <th className="pb-2 font-medium w-20 text-center">Done</th>
                      <th className="pb-2 text-right font-medium w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {group.sets.map((s) => (
                      <tr key={s.id} className={cn(s.isCompleted && 'bg-lime-soft/25')}>
                        <td className="py-2 font-bold text-primary">{s.setOrder}</td>
                        <td className="py-2 pr-2">
                          <select
                            aria-label={`Set ${s.setOrder} type`}
                            value={s.setType}
                            onChange={(e) =>
                              updateLocalSet(s.id, { setType: e.target.value as SetTypeApi }, true)
                            }
                            className="h-9 w-full rounded-lg border border-border-subtle bg-recessed px-2 text-[11px] font-semibold text-primary focus:border-lime focus:outline-none"
                          >
                            {SET_TYPES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 pr-2">
                          <Input
                            type="number"
                            step="0.5"
                            aria-label={`Set ${s.setOrder} weight kg`}
                            className="h-9 w-20 px-2 text-xs font-semibold"
                            value={s.weightKg ?? ''}
                            onChange={(e) =>
                              updateLocalSet(s.id, {
                                weightKg: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            onBlur={() => void persistSet(s)}
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <Input
                            type="number"
                            aria-label={`Set ${s.setOrder} reps`}
                            className="h-9 w-16 px-2 text-xs font-semibold"
                            value={s.reps ?? ''}
                            onChange={(e) =>
                              updateLocalSet(s.id, {
                                reps: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            onBlur={() => void persistSet(s)}
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <Input
                            type="number"
                            step="0.5"
                            min="1"
                            max="10"
                            aria-label={`Set ${s.setOrder} RPE`}
                            className="h-9 w-16 px-2 text-xs"
                            value={s.rpe ?? ''}
                            onChange={(e) =>
                              updateLocalSet(s.id, {
                                rpe: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            onBlur={() => void persistSet(s)}
                          />
                        </td>
                        <td className="py-2 text-center">
                          <button
                            type="button"
                            onClick={() => toggleSetComplete(s)}
                            aria-label={`Mark set ${s.setOrder} ${s.isCompleted ? 'incomplete' : 'complete'}`}
                            className={cn(
                              'inline-flex h-8 w-8 items-center justify-center rounded-full transition-all',
                              s.isCompleted
                                ? 'bg-lime text-lime-ink shadow-glow-lime'
                                : 'border border-border-strong bg-recessed text-transparent hover:border-lime',
                            )}
                          >
                            <Check className="h-4 w-4 stroke-[3]" />
                          </button>
                        </td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            aria-label={`Delete set ${s.setOrder}`}
                            onClick={() => deleteSetMutation.mutate(s.id)}
                            className="p-1 text-secondary hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))
        )}

        <div className="flex justify-center pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAbandonOpen(true)}
            className="text-danger hover:bg-danger/10 hover:text-danger"
          >
            <XCircle className="h-4 w-4" />
            Abandon Session
          </Button>
        </div>
      </main>

      {/* Pinned Rest Timer Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-border-strong bg-recessed shadow-2xl">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-soft text-purple-bright">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted">Rest Timer</p>
              <p className="text-lg font-extrabold text-lime tabular-nums leading-none">
                {restRemaining > 0 ? formatDuration(restRemaining) : 'Ready'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {restRemaining > 0 ? (
              <>
                <Button size="sm" variant="surface" onClick={() => adjustRest(-15)}>-15s</Button>
                <Button size="sm" variant="surface" onClick={() => adjustRest(15)}>+15s</Button>
                <Button
                  size="sm"
                  variant="purple"
                  onClick={() => {
                    if (restPaused) {
                      setRestPaused(false)
                      setRestEndAt(Date.now() + restRemaining * 1000)
                    } else {
                      setRestPaused(true)
                      setRestEndAt(null)
                    }
                  }}
                >
                  {restPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setRestEndAt(null)
                    setRestRemaining(0)
                  }}
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : (
              <Button size="sm" variant="purple" onClick={() => startRest(90)}>
                Start 90s Rest
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Finish Workout Dialog */}
      <Dialog open={finishOpen} onOpenChange={setFinishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Workout?</DialogTitle>
            <DialogDescription>
              Finalizes this session atomically in PostgreSQL and records a WORKOUT_COMPLETED outbox event.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
              <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                <p className="text-lg font-extrabold text-lime">{formatDuration(elapsedSec)}</p>
                <p className="text-[10px] text-muted">Duration</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                <p className="text-lg font-extrabold text-primary">{completedSets}/{totalSets}</p>
                <p className="text-[10px] text-muted">Sets Done</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                <p className="text-lg font-extrabold text-purple-bright">{Math.round(liveVolumeKg)}</p>
                <p className="text-[10px] text-muted">Volume (kg)</p>
              </div>
            </div>

            <div>
              <Label htmlFor="finish-rating">Session Rating (1–5)</Label>
              <div className="flex gap-2 mt-1">
                {[1, 2, 3, 4, 5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setFinishRating(r)}
                    className={cn(
                      'h-9 w-9 rounded-lg border text-xs font-bold transition-colors',
                      finishRating === r
                        ? 'border-lime bg-lime text-lime-ink'
                        : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="finish-notes">Notes (optional)</Label>
              <Textarea
                id="finish-notes"
                rows={2}
                placeholder="How did the session feel?"
                value={finishNotes}
                onChange={(e) => setFinishNotes(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setFinishOpen(false)}>Keep Training</Button>
              <Button
                variant="lime"
                disabled={completeMutation.isPending || completedSets === 0}
                onClick={() => completeMutation.mutate()}
              >
                {completeMutation.isPending ? 'Completing...' : 'Confirm Complete'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Abandon Session Confirmation Dialog */}
      <Dialog open={abandonOpen} onOpenChange={setAbandonOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abandon Workout Session?</DialogTitle>
            <DialogDescription>
              This marks the session as abandoned and clears local offline drafts.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAbandonOpen(false)}>Cancel</Button>
            <Button
              variant="surface"
              disabled={abandonMutation.isPending}
              onClick={() => abandonMutation.mutate()}
              className="border-danger/40 text-danger hover:bg-danger/10"
            >
              {abandonMutation.isPending ? 'Abandoning...' : 'Abandon Session'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
