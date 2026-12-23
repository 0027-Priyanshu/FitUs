import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  SkipForward,
  Timer,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ExerciseVisual } from '@/components/common/ExerciseVisual'
import { useFitUsStore } from '@/store/useFitUsStore'
import { MOCK_EXERCISES } from '@/data/exercises'
import { cn, formatDuration } from '@/lib/utils'
import type { WorkoutSetLog } from '@/types'

/**
 * Distraction-free Active Workout interface inspired by Reference Image 2
 * (working sets table + lime checkmark toggles + Exercise tips + timestamp-based rest timer).
 */
export function ActiveWorkoutPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const plans = useFitUsStore((s) => s.plans)
  const pushToast = useFitUsStore((s) => s.pushToast)

  const plan = useMemo(
    () => plans.find((p) => p.id === sessionId) ?? plans[0],
    [plans, sessionId],
  )

  const [currentIdx, setCurrentIdx] = useState(0)
  const [detailTab, setDetailTab] = useState<'overview' | 'muscles' | 'instructions'>('overview')
  const [finishOpen, setFinishOpen] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)
  const startedAtRef = useRef<number>(Date.now())

  // Timestamp-based Rest Timer (stays accurate even if tab is backgrounded)
  const [restEndAt, setRestEndAt] = useState<number | null>(null)
  const [restRemaining, setRestRemaining] = useState(0)
  const [restPaused, setRestPaused] = useState(false)

  const [setsByEx, setSetsByEx] = useState<Record<string, WorkoutSetLog[]>>(() => {
    const map: Record<string, WorkoutSetLog[]> = {}
    for (const pe of plan.exercises) {
      map[pe.exerciseId] = Array.from({ length: pe.targetSets }, (_, i) => ({
        id: `${pe.exerciseId}-set-${i + 1}`,
        setOrder: i + 1,
        setType: 'WORKING',
        weightKg: pe.targetWeightKg,
        reps: 8,
        rpe: 7.5 + (i >= 2 ? 0.5 : 0),
        restSeconds: pe.restSeconds,
        completed: i === 0 && pe.exerciseId === plan.exercises[0]?.exerciseId,
        previousHint: `${pe.targetWeightKg} × 8`,
      }))
    }
    return map
  })

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000))
      if (restEndAt && !restPaused) {
        const left = Math.max(0, Math.ceil((restEndAt - Date.now()) / 1000))
        setRestRemaining(left)
        if (left === 0) {
          setRestEndAt(null)
        }
      }
    }, 500)
    return () => window.clearInterval(id)
  }, [restEndAt, restPaused])

  const activePlanned = plan.exercises[currentIdx] ?? plan.exercises[0]
  const activeExercise = MOCK_EXERCISES.find((e) => e.id === activePlanned.exerciseId) ?? MOCK_EXERCISES[0]
  const activeSets = setsByEx[activeExercise.id] ?? []

  const totalSets = Object.values(setsByEx).reduce((acc, arr) => acc + arr.length, 0)
  const completedSets = Object.values(setsByEx).reduce(
    (acc, arr) => acc + arr.filter((s) => s.completed).length,
    0,
  )
  const totalVolumeKg = Object.values(setsByEx).reduce(
    (acc, arr) =>
      acc +
      arr
        .filter((s) => s.completed && s.setType !== 'WARMUP')
        .reduce((sum, s) => sum + s.weightKg * s.reps, 0),
    0,
  )

  const startRest = (seconds: number) => {
    setRestPaused(false)
    setRestRemaining(seconds)
    setRestEndAt(Date.now() + seconds * 1000)
  }

  const toggleSetComplete = (setId: string, restSeconds: number) => {
    const currentSet = (setsByEx[activeExercise.id] ?? []).find((s) => s.id === setId)
    const shouldStartRest = currentSet ? !currentSet.completed : false
    setSetsByEx((prev) => ({
      ...prev,
      [activeExercise.id]: (prev[activeExercise.id] ?? []).map((s) =>
        s.id === setId ? { ...s, completed: !s.completed } : s,
      ),
    }))
    if (shouldStartRest) {
      startRest(restSeconds)
    }
  }

  const updateSetField = (setId: string, field: 'weightKg' | 'reps' | 'rpe', val: number) => {
    setSetsByEx((prev) => ({
      ...prev,
      [activeExercise.id]: (prev[activeExercise.id] ?? []).map((s) =>
        s.id === setId ? { ...s, [field]: val } : s,
      ),
    }))
  }

  const addSet = () => {
    const last = activeSets[activeSets.length - 1]
    const nextOrder = activeSets.length + 1
    setSetsByEx((prev) => ({
      ...prev,
      [activeExercise.id]: [
        ...(prev[activeExercise.id] ?? []),
        {
          id: `${activeExercise.id}-set-${Date.now()}`,
          setOrder: nextOrder,
          setType: 'WORKING',
          weightKg: last?.weightKg ?? activePlanned.targetWeightKg,
          reps: last?.reps ?? 8,
          rpe: 8,
          restSeconds: last?.restSeconds ?? activePlanned.restSeconds,
          completed: false,
        },
      ],
    }))
  }

  const completeNextSet = () => {
    const next = activeSets.find((s) => !s.completed)
    if (next) {
      toggleSetComplete(next.id, next.restSeconds)
    } else {
      addSet()
    }
  }

  const adjustRest = (delta: number) => {
    const next = Math.max(0, restRemaining + delta)
    setRestRemaining(next)
    setRestEndAt(next > 0 && !restPaused ? Date.now() + next * 1000 : null)
  }

  const confirmFinish = () => {
    setFinishOpen(false)
    pushToast({
      title: 'Workout Preview Finished',
      description: `${completedSets} sets logged (${Math.round(totalVolumeKg)} kg est.). Real saving & XP unlock in Phase 4–6.`,
      variant: 'lime',
    })
    navigate('/workouts')
  }

  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4">
          <Link
            to="/workouts"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-secondary hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </Link>

          <div className="text-center min-w-0">
            <p className="text-xs font-bold text-primary truncate">{plan.name}</p>
            <p className="text-[11px] font-semibold text-lime tabular-nums">
              {formatDuration(elapsedSec)} • {completedSets}/{totalSets} sets
            </p>
          </div>

          <Button size="sm" variant="lime" onClick={() => setFinishOpen(true)}>
            Finish
          </Button>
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
        {/* Exercise Navigator */}
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="surface"
            size="sm"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </Button>
          <div className="text-center">
            <Badge variant="default" className="mb-1">
              Exercise {currentIdx + 1} of {plan.exercises.length}
            </Badge>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{activeExercise.name}</h1>
          </div>
          <Button
            variant="surface"
            size="sm"
            disabled={currentIdx >= plan.exercises.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(plan.exercises.length - 1, i + 1))}
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Underline Tabs (Reference Image 2) */}
        <div className="flex items-center gap-6 border-b border-border-subtle">
          {(['overview', 'muscles', 'instructions'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setDetailTab(t)}
              className={cn(
                'relative pb-2.5 text-sm font-semibold capitalize transition-colors',
                detailTab === t ? 'text-lime' : 'text-secondary hover:text-primary',
              )}
            >
              {t}
              {detailTab === t && (
                <span className="absolute bottom-0 inset-x-0 h-0.5 rounded-full bg-lime" />
              )}
            </button>
          ))}
        </div>

        {detailTab === 'overview' && (
          <div className="space-y-4">
            {/* Metadata Strip (Image 2 Pattern) */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-border-subtle bg-surface p-3">
                <p className="text-xs font-bold text-primary">{activeExercise.movementPattern}</p>
                <p className="text-[10px] text-muted mt-0.5">Movement</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface p-3">
                <p className="text-xs font-bold text-lime">{activeExercise.primaryMuscle}</p>
                <p className="text-[10px] text-muted mt-0.5">Primary Muscle</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface p-3">
                <p className="text-xs font-bold text-primary tabular-nums">{activePlanned.targetReps}</p>
                <p className="text-[10px] text-muted mt-0.5">Target Reps</p>
              </div>
            </div>

            {/* Working Sets Card (Image 2 Table Pattern) */}
            <Card className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary">Working Sets</h2>
                <span className="text-[11px] text-muted">Local session demo only</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left text-xs">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider text-muted">
                      <th className="pb-2 font-medium">Set</th>
                      <th className="pb-2 font-medium">Prev</th>
                      <th className="pb-2 font-medium">Weight (kg)</th>
                      <th className="pb-2 font-medium">Reps</th>
                      <th className="pb-2 font-medium">RPE</th>
                      <th className="pb-2 font-medium">Rest</th>
                      <th className="pb-2 text-right font-medium">Done</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {activeSets.map((s) => (
                      <tr key={s.id} className={cn(s.completed && 'bg-lime-soft/30')}>
                        <td className="py-2.5 font-bold text-primary">{s.setOrder}</td>
                        <td className="py-2.5 text-muted">{s.previousHint ?? '—'}</td>
                        <td className="py-2 pr-2">
                          <Input
                            type="number"
                            step="2.5"
                            className="h-9 w-20 px-2 text-xs font-semibold"
                            value={s.weightKg}
                            onChange={(e) => updateSetField(s.id, 'weightKg', Number(e.target.value) || 0)}
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <Input
                            type="number"
                            className="h-9 w-16 px-2 text-xs font-semibold"
                            value={s.reps}
                            onChange={(e) => updateSetField(s.id, 'reps', Number(e.target.value) || 0)}
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <Input
                            type="number"
                            step="0.5"
                            min="1"
                            max="10"
                            className="h-9 w-16 px-2 text-xs"
                            value={s.rpe ?? 8}
                            onChange={(e) => updateSetField(s.id, 'rpe', Number(e.target.value) || 8)}
                          />
                        </td>
                        <td className="py-2.5 text-secondary">{s.restSeconds}s</td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => toggleSetComplete(s.id, s.restSeconds)}
                            aria-label={`Mark set ${s.setOrder} ${s.completed ? 'incomplete' : 'complete'}`}
                            className={cn(
                              'inline-flex h-8 w-8 items-center justify-center rounded-full transition-all',
                              s.completed
                                ? 'bg-lime text-lime-ink shadow-glow-lime'
                                : 'border border-border-strong bg-recessed text-transparent hover:border-lime',
                            )}
                          >
                            <Check className="h-4 w-4 stroke-[3]" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <Button variant="lime" size="lg" onClick={completeNextSet}>
                  Log Set
                </Button>
                <Button variant="surface" size="lg" onClick={addSet}>
                  <Plus className="h-4 w-4" />
                  Add Set
                </Button>
              </div>
            </Card>

            {/* Exercise Tips Card (Image 2 Pattern) */}
            <Card className="p-4 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold text-lime">Exercise tips</p>
                <p className="text-xs text-secondary leading-relaxed">{activeExercise.tips}</p>
              </div>
              <ExerciseVisual muscle={activeExercise.primaryMuscle} compact />
            </Card>
          </div>
        )}

        {detailTab === 'muscles' && (
          <Card className="p-5 flex flex-col sm:flex-row gap-5 items-center">
            <ExerciseVisual muscle={activeExercise.primaryMuscle} className="sm:w-52 shrink-0 h-44" />
            <div className="space-y-3 flex-1">
              <div>
                <p className="text-xs text-muted uppercase">Primary Muscle</p>
                <Badge variant="lime" className="mt-1">{activeExercise.primaryMuscle}</Badge>
              </div>
              <div>
                <p className="text-xs text-muted uppercase">Secondary Muscles</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {activeExercise.secondaryMuscles.length ? (
                    activeExercise.secondaryMuscles.map((m) => (
                      <Badge key={m} variant="purple">{m}</Badge>
                    ))
                  ) : (
                    <span className="text-xs text-secondary">Isolation focus</span>
                  )}
                </div>
              </div>
              <p className="text-xs text-secondary">
                Equipment: <strong className="text-primary">{activeExercise.equipment}</strong>
              </p>
            </div>
          </Card>
        )}

        {detailTab === 'instructions' && (
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-bold text-primary">Step-by-step Form Guide</h2>
            <ol className="space-y-2.5 list-decimal list-inside text-xs text-secondary leading-relaxed">
              {activeExercise.instructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </Card>
        )}
      </main>

      {/* Pinned Rest Timer Bar (solid surface prevents bright button bleed-through) */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-border-strong bg-recessed shadow-2xl">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-soft text-purple-bright">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted">
                Rest Timer
              </p>
              <p className="text-lg font-extrabold text-lime tabular-nums leading-none">
                {restRemaining > 0 ? formatDuration(restRemaining) : 'Ready'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {restRemaining > 0 ? (
              <>
                <Button
                  size="sm"
                  variant="surface"
                  aria-label="Subtract 15 seconds from rest timer"
                  onClick={() => adjustRest(-15)}
                >
                  -15s
                </Button>
                <Button
                  size="sm"
                  variant="surface"
                  aria-label="Add 15 seconds to rest timer"
                  onClick={() => adjustRest(15)}
                >
                  +15s
                </Button>
                <Button
                  size="sm"
                  variant="purple"
                  aria-label={restPaused ? 'Resume rest timer' : 'Pause rest timer'}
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
                  aria-label="Skip rest timer"
                  onClick={() => {
                    setRestEndAt(null)
                    setRestRemaining(0)
                  }}
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="purple"
                onClick={() => startRest(activePlanned.restSeconds)}
              >
                Start {activePlanned.restSeconds}s Rest
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Finish Workout Confirmation Dialog */}
      <Dialog open={finishOpen} onOpenChange={setFinishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finish Workout?</DialogTitle>
            <DialogDescription>
              Review your session preview summary before closing.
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
                <p className="text-lg font-extrabold text-purple-bright">{Math.round(totalVolumeKg)}</p>
                <p className="text-[10px] text-muted">Volume (kg)</p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-amber-accent/25 bg-amber-accent/10 p-3 text-xs text-secondary">
              <ShieldAlert className="h-4 w-4 text-amber-accent shrink-0 mt-0.5" />
              <span>
                Phase 2 UI preview only — no workout is saved to PostgreSQL and no XP or achievements are granted until Phases 4–6.
              </span>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setFinishOpen(false)}>Keep Training</Button>
              <Button variant="lime" onClick={confirmFinish}>Confirm Finish</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
