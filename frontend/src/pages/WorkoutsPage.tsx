import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Calendar,
  Check,
  Clock,
  Dumbbell,
  Edit3,
  Flame,
  Play,
  Plus,
  Search,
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
import { useFitUsStore } from '@/store/useFitUsStore'
import { MOCK_EXERCISES, MUSCLE_GROUPS } from '@/data/exercises'
import { MOCK_WORKOUT_HISTORY, WEEKLY_CALENDAR_TEMPLATE } from '@/data/workouts'
import { cn, formatWeight } from '@/lib/utils'
import type { DifficultyLevel, PlannedExercise, WorkoutPlan } from '@/types'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function WorkoutsPage() {
  const navigate = useNavigate()
  const plans = useFitUsStore((s) => s.plans)
  const addPlan = useFitUsStore((s) => s.addPlan)
  const updatePlan = useFitUsStore((s) => s.updatePlan)
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [tab, setTab] = useState<'planner' | 'history'>('planner')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null)

  const [planName, setPlanName] = useState('')
  const [planDesc, setPlanDesc] = useState('')
  const [planDifficulty, setPlanDifficulty] = useState<DifficultyLevel>('Intermediate')
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Thu'])
  const [selectedExercises, setSelectedExercises] = useState<PlannedExercise[]>([])
  const [exSearch, setExSearch] = useState('')
  const [exMuscle, setExMuscle] = useState<string>('All')

  const filteredCatalog = useMemo(
    () =>
      MOCK_EXERCISES.filter((e) => {
        const matchesSearch = e.name.toLowerCase().includes(exSearch.toLowerCase())
        const matchesMuscle = exMuscle === 'All' || e.primaryMuscle === exMuscle
        return matchesSearch && matchesMuscle
      }),
    [exSearch, exMuscle],
  )

  const openCreate = () => {
    setEditingPlanId(null)
    setPlanName('')
    setPlanDesc('')
    setPlanDifficulty('Intermediate')
    setSelectedDays(['Mon', 'Thu'])
    setSelectedExercises([
      { exerciseId: 'ex-bench-press', targetSets: 3, targetReps: '8–10', targetWeightKg: 70, restSeconds: 90 },
    ])
    setDialogOpen(true)
  }

  const openEdit = (plan: WorkoutPlan) => {
    setEditingPlanId(plan.id)
    setPlanName(plan.name)
    setPlanDesc(plan.description)
    setPlanDifficulty(plan.difficulty)
    setSelectedDays(plan.scheduledDays)
    setSelectedExercises(plan.exercises.map((e) => ({ ...e })))
    setDialogOpen(true)
  }

  const toggleDay = (d: string) => {
    setSelectedDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    )
  }

  const addExerciseToPlan = (exerciseId: string) => {
    if (selectedExercises.some((e) => e.exerciseId === exerciseId)) return
    setSelectedExercises((prev) => [
      ...prev,
      { exerciseId, targetSets: 3, targetReps: '10–12', targetWeightKg: 20, restSeconds: 75 },
    ])
  }

  const savePlan = () => {
    if (!planName.trim() || selectedExercises.length === 0) {
      pushToast({
        title: 'Add a name and at least one exercise',
        variant: 'danger',
      })
      return
    }
    const durationMin = Math.max(20, selectedExercises.reduce((acc, e) => acc + e.targetSets * 2.5, 0))
    const payload: WorkoutPlan = {
      id: editingPlanId ?? `plan-custom-${Date.now()}`,
      name: planName.trim(),
      description: planDesc.trim() || 'Custom workout routine created in Phase 2 planner.',
      focus: 'Custom Routine',
      difficulty: planDifficulty,
      durationMin: Math.round(durationMin),
      estimatedCalories: Math.round(durationMin * 7.5),
      scheduledDays: selectedDays,
      exercises: selectedExercises,
      isActive: true,
    }
    if (editingPlanId) {
      updatePlan(payload)
      pushToast({ title: 'Workout Updated (Local State)', variant: 'lime' })
    } else {
      addPlan(payload)
      pushToast({ title: 'Workout Plan Created (Local State)', variant: 'lime' })
    }
    setDialogOpen(false)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workout Planner"
        subtitle="Schedule your weekly split, customize routines, and launch distraction-free workout sessions."
        showSampleTag
        actions={
          <Button variant="lime" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Workout
          </Button>
        }
      />

      {/* Underline Tabs (Reference Image 2 Pattern) */}
      <div className="flex items-center gap-6 border-b border-border-subtle">
        {(['planner', 'history'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'relative pb-3 text-sm font-semibold capitalize transition-colors',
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
          {/* Weekly Calendar Strip */}
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-lime" />
                <h2 className="text-sm font-semibold">This Week&apos;s Split</h2>
              </div>
              <span className="text-xs text-muted">Planned rest days bridge daily streaks</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {WEEKLY_CALENDAR_TEMPLATE.map((slot) => {
                const plan = plans.find((p) => p.id === slot.planId)
                return (
                  <div
                    key={slot.day}
                    className={cn(
                      'rounded-tile border p-3 flex flex-col justify-between gap-2 min-h-[104px]',
                      slot.status === 'today'
                        ? 'border-lime/50 bg-lime-soft/50'
                        : slot.status === 'completed'
                          ? 'border-emerald-accent/25 bg-recessed'
                          : 'border-border-subtle bg-recessed/70',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-primary">{slot.day}</span>
                      {slot.status === 'completed' ? (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-lime text-lime-ink">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      ) : slot.status === 'today' ? (
                        <Badge variant="solidLime" className="px-1.5 py-0 text-[9px]">TODAY</Badge>
                      ) : slot.status === 'rest' ? (
                        <Badge variant="default" className="px-1.5 py-0 text-[9px]">REST</Badge>
                      ) : null}
                    </div>
                    {plan ? (
                      <div>
                        <p className="text-xs font-semibold text-primary line-clamp-2">{plan.name}</p>
                        <p className="text-[10px] text-muted mt-0.5 tabular-nums">{plan.durationMin} min</p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted">Recovery &amp; mobility</p>
                    )}
                  </div>
                )
              })}
            </div>
          </Card>

          {/* Workout Plans Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {plans.map((plan) => (
              <Card key={plan.id} hover className="flex flex-col justify-between">
                <CardHeader>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle>{plan.name}</CardTitle>
                      <Badge variant="purple">{plan.difficulty}</Badge>
                    </div>
                    <p className="text-xs text-secondary">{plan.description}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => openEdit(plan)}
                    aria-label={`Edit ${plan.name}`}
                  >
                    <Edit3 className="h-4 w-4" />
                  </Button>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-secondary tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-lime" /> ~{plan.durationMin} min
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-amber-accent" /> ~{plan.estimatedCalories} est. kcal
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Dumbbell className="h-3.5 w-3.5 text-purple-bright" /> {plan.exercises.length} exercises
                    </span>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-border-subtle bg-recessed p-3">
                    {plan.exercises.slice(0, 4).map((pe) => {
                      const ex = MOCK_EXERCISES.find((e) => e.id === pe.exerciseId)
                      return (
                        <div key={pe.exerciseId} className="flex items-center justify-between text-xs">
                          <span className="text-primary truncate">{ex?.name ?? pe.exerciseId}</span>
                          <span className="text-muted tabular-nums shrink-0 ml-2">
                            {pe.targetSets} × {pe.targetReps} • {pe.restSeconds}s rest
                          </span>
                        </div>
                      )
                    })}
                    {plan.exercises.length > 4 && (
                      <p className="text-[11px] text-muted pt-1">
                        +{plan.exercises.length - 4} more exercises
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {plan.scheduledDays.map((d) => (
                        <span
                          key={d}
                          className="rounded-md bg-elevated px-2 py-0.5 text-[10px] font-semibold text-secondary"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      variant="lime"
                      onClick={() => navigate(`/workouts/active/${plan.id}`)}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Start
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {MOCK_WORKOUT_HISTORY.map((item) => (
            <Card key={item.id} hover className="p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-primary">{item.title}</h3>
                    {item.prsHit > 0 && (
                      <Badge variant="lime">{item.prsHit} PR</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted">{item.dateLabel} • {item.muscles.join(', ')}</p>
                </div>
                <div className="grid grid-cols-3 gap-4 sm:gap-6 text-xs tabular-nums">
                  <div>
                    <p className="text-muted text-[10px] uppercase">Duration</p>
                    <p className="font-bold text-primary">{item.durationMin} min</p>
                  </div>
                  <div>
                    <p className="text-muted text-[10px] uppercase">Volume</p>
                    <p className="font-bold text-lime">{formatWeight(item.totalVolumeKg, unitSystem)}</p>
                  </div>
                  <div>
                    <p className="text-muted text-[10px] uppercase">Est. Burn</p>
                    <p className="font-bold text-purple-bright">{item.estimatedCalories} kcal</p>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Workout Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingPlanId ? 'Edit Workout Routine' : 'Create Workout Routine'}</DialogTitle>
            <DialogDescription>
              Saved in browser memory for Phase 2 UI preview. Backend persistence connects in Phase 4.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="wp-name">Routine Name</Label>
                <Input
                  id="wp-name"
                  placeholder="e.g., Push Day A"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="wp-diff">Difficulty</Label>
                <select
                  id="wp-diff"
                  value={planDifficulty}
                  onChange={(e) => setPlanDifficulty(e.target.value as DifficultyLevel)}
                  className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <Label htmlFor="wp-desc">Description</Label>
              <Textarea
                id="wp-desc"
                placeholder="Focus, tempo notes, or session goal..."
                value={planDesc}
                onChange={(e) => setPlanDesc(e.target.value)}
              />
            </div>

            <div>
              <Label>Scheduled Days</Label>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                      selectedDays.includes(d)
                        ? 'border-lime bg-lime text-lime-ink'
                        : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Exercises Configuration */}
            <div>
              <Label>Selected Exercises ({selectedExercises.length})</Label>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {selectedExercises.map((pe, idx) => {
                  const ex = MOCK_EXERCISES.find((e) => e.id === pe.exerciseId)
                  return (
                    <div
                      key={`${pe.exerciseId}-${idx}`}
                      className="grid grid-cols-12 items-center gap-2 rounded-xl border border-border-subtle bg-recessed p-2.5 text-xs"
                    >
                      <span className="col-span-12 sm:col-span-4 font-semibold text-primary truncate">
                        {ex?.name}
                      </span>
                      <div className="col-span-3 sm:col-span-2">
                        <Input
                          type="number"
                          aria-label="Sets"
                          className="h-8 px-2 text-xs"
                          value={pe.targetSets}
                          onChange={(e) =>
                            setSelectedExercises((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, targetSets: Number(e.target.value) || 1 } : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <Input
                          aria-label="Reps"
                          className="h-8 px-2 text-xs"
                          value={pe.targetReps}
                          onChange={(e) =>
                            setSelectedExercises((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, targetReps: e.target.value } : item)),
                            )
                          }
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-3">
                        <Input
                          type="number"
                          aria-label="Rest seconds"
                          className="h-8 px-2 text-xs"
                          value={pe.restSeconds}
                          onChange={(e) =>
                            setSelectedExercises((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, restSeconds: Number(e.target.value) || 60 } : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedExercises((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 text-secondary hover:text-danger"
                          aria-label="Remove exercise"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Exercise Picker */}
            <div className="rounded-xl border border-border-subtle bg-recessed/70 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <Input
                    placeholder="Search exercises to add..."
                    value={exSearch}
                    onChange={(e) => setExSearch(e.target.value)}
                    className="h-9 pl-8 text-xs"
                  />
                </div>
                <select
                  value={exMuscle}
                  onChange={(e) => setExMuscle(e.target.value)}
                  className="h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-primary focus:border-lime focus:outline-none"
                >
                  {MUSCLE_GROUPS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {filteredCatalog.map((ex) => {
                  const added = selectedExercises.some((s) => s.exerciseId === ex.id)
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      disabled={added}
                      onClick={() => addExerciseToPlan(ex.id)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                        added
                          ? 'border-lime/25 bg-lime-soft text-lime opacity-70 cursor-default'
                          : 'border-border-subtle bg-surface text-secondary hover:border-lime/50 hover:text-primary',
                      )}
                    >
                      {added ? '✓ ' : '+ '}
                      {ex.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button variant="lime" onClick={savePlan}>
                {editingPlanId ? 'Save Changes' : 'Create Workout'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
