import { lazy, Suspense, useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Edit3,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ExerciseVisual } from '@/components/common/ExerciseVisual'
import { EmptyState, ErrorStateCard, SkeletonCard } from '@/components/common/States'
import {
  fitusApi,
  type CreateExercisePayload,
  type DifficultyApi,
  type EquipmentApi,
  type ExerciseCategoryApi,
  type ExerciseDetailDto,
  type TrackingTypeApi,
} from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn } from '@/lib/utils'

const LazyExercise3DViewer = lazy(() =>
  import('@/components/exercise-3d/Exercise3DViewer').then((m) => ({
    default: m.Exercise3DViewer,
  })),
)

const CATEGORIES: Array<'ALL' | ExerciseCategoryApi> = [
  'ALL',
  'STRENGTH',
  'CARDIO',
  'MOBILITY',
  'PLYOMETRICS',
  'CALISTHENICS',
]

const EQUIPMENT_FILTERS: Array<'ALL' | EquipmentApi> = [
  'ALL',
  'BARBELL',
  'DUMBBELL',
  'CABLE',
  'MACHINE',
  'BODYWEIGHT',
  'KETTLEBELL',
  'BAND',
  'OTHER',
]

const DIFFICULTIES: Array<'ALL' | DifficultyApi> = ['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']
const TRACKING_TYPES: TrackingTypeApi[] = ['WEIGHT_REPS', 'BODYWEIGHT_REPS', 'TIME', 'DISTANCE_TIME']

function formatEnum(val: string | null | undefined): string {
  if (!val) return '—'
  return val
    .toLowerCase()
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
}

export function ExercisesPage() {
  const queryClient = useQueryClient()
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [searchInput, setSearchInput] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [muscle, setMuscle] = useState<string>('all')
  const [category, setCategory] = useState<'ALL' | ExerciseCategoryApi>('ALL')
  const [equipment, setEquipment] = useState<'ALL' | EquipmentApi>('ALL')
  const [difficulty, setDifficulty] = useState<'ALL' | DifficultyApi>('ALL')
  const [page, setPage] = useState(0)
  const pageSize = 12

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<'overview' | 'muscles' | 'instructions' | '3d'>('overview')

  // Create / Edit custom exercise dialog state
  const [formOpen, setFormOpen] = useState(false)
  const [editingExercise, setEditingExercise] = useState<ExerciseDetailDto | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<ExerciseDetailDto | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [instructions, setInstructions] = useState('')
  const [tips, setTips] = useState('')
  const [formCategory, setFormCategory] = useState<ExerciseCategoryApi>('STRENGTH')
  const [formEquipment, setFormEquipment] = useState<EquipmentApi>('BARBELL')
  const [formDifficulty, setFormDifficulty] = useState<DifficultyApi>('INTERMEDIATE')
  const [movementPattern, setMovementPattern] = useState('')
  const [trackingType, setTrackingType] = useState<TrackingTypeApi>('WEIGHT_REPS')
  const [metValue, setMetValue] = useState('5.0')
  const [primaryMuscles, setPrimaryMuscles] = useState<string[]>([])
  const [secondaryMuscles, setSecondaryMuscles] = useState<string[]>([])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
      setPage(0)
    }, 280)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const muscleGroupsQuery = useQuery({
    queryKey: queryKeys.exercises.muscleGroups,
    queryFn: ({ signal }) => fitusApi.exercises.muscleGroups(signal),
    staleTime: 5 * 60_000,
  })

  const listParams = {
    q: debouncedQuery || undefined,
    muscle: muscle !== 'all' ? muscle : undefined,
    category: category !== 'ALL' ? category : undefined,
    equipment: equipment !== 'ALL' ? equipment : undefined,
    difficulty: difficulty !== 'ALL' ? difficulty : undefined,
    page,
    size: pageSize,
  }

  const exercisesQuery = useQuery({
    queryKey: queryKeys.exercises.list(listParams),
    queryFn: ({ signal }) => fitusApi.exercises.list(listParams, signal),
    placeholderData: (prev) => prev,
  })

  const detailQuery = useQuery({
    queryKey: queryKeys.exercises.detail(selectedId ?? ''),
    queryFn: ({ signal }) => fitusApi.exercises.get(selectedId!, signal),
    enabled: Boolean(selectedId),
  })

  const saveMutation = useMutation({
    mutationFn: async (payload: CreateExercisePayload) => {
      if (editingExercise) {
        return fitusApi.exercises.update(editingExercise.id, payload)
      }
      return fitusApi.exercises.create(payload)
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['exercises'] })
      setFormOpen(false)
      setSelectedId(saved.id)
      pushToast({
        title: editingExercise ? 'Custom exercise updated' : 'Custom exercise created',
        variant: 'lime',
      })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to save exercise'
      pushToast({ title: 'Save failed', description: msg, variant: 'danger' })
    },
  })

  const archiveMutation = useMutation({
    mutationFn: (id: string) => fitusApi.exercises.archive(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['exercises'] })
      setArchiveTarget(null)
      setSelectedId(null)
      pushToast({ title: 'Custom exercise archived', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to archive exercise'
      pushToast({ title: 'Archive failed', description: msg, variant: 'danger' })
    },
  })

  const resetFilters = () => {
    setSearchInput('')
    setDebouncedQuery('')
    setMuscle('all')
    setCategory('ALL')
    setEquipment('ALL')
    setDifficulty('ALL')
    setPage(0)
  }

  const openCreateForm = () => {
    setEditingExercise(null)
    setName('')
    setDescription('')
    setInstructions('')
    setTips('')
    setFormCategory('STRENGTH')
    setFormEquipment('DUMBBELL')
    setFormDifficulty('INTERMEDIATE')
    setMovementPattern('Compound')
    setTrackingType('WEIGHT_REPS')
    setMetValue('5.0')
    setPrimaryMuscles([])
    setSecondaryMuscles([])
    setFormOpen(true)
  }

  const openEditForm = (ex: ExerciseDetailDto) => {
    setEditingExercise(ex)
    setName(ex.name)
    setDescription(ex.description ?? '')
    setInstructions(ex.instructions ?? '')
    setTips(ex.tips ?? '')
    setFormCategory(ex.category)
    setFormEquipment(ex.equipment)
    setFormDifficulty(ex.difficulty)
    setMovementPattern(ex.movementPattern ?? '')
    setTrackingType(ex.trackingType)
    setMetValue(ex.metValue != null ? String(ex.metValue) : '5.0')
    setPrimaryMuscles(ex.primaryMuscles)
    setSecondaryMuscles(ex.secondaryMuscles)
    setFormOpen(true)
  }

  const toggleMuscleSelection = (slug: string, target: 'primary' | 'secondary') => {
    if (target === 'primary') {
      setPrimaryMuscles((prev) =>
        prev.includes(slug) ? prev.filter((m) => m !== slug) : [...prev, slug],
      )
      setSecondaryMuscles((prev) => prev.filter((m) => m !== slug))
    } else {
      setSecondaryMuscles((prev) =>
        prev.includes(slug) ? prev.filter((m) => m !== slug) : [...prev, slug],
      )
      setPrimaryMuscles((prev) => prev.filter((m) => m !== slug))
    }
  }

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      pushToast({ title: 'Exercise name is required', variant: 'danger' })
      return
    }
    const parsedMet = Number(metValue)
    saveMutation.mutate({
      name: name.trim(),
      description: description.trim() || undefined,
      instructions: instructions.trim() || undefined,
      tips: tips.trim() || undefined,
      category: formCategory,
      equipment: formEquipment,
      difficulty: formDifficulty,
      movementPattern: movementPattern.trim() || undefined,
      trackingType,
      metValue: Number.isFinite(parsedMet) && parsedMet > 0 ? parsedMet : undefined,
      primaryMuscles,
      secondaryMuscles,
    })
  }

  const muscleGroups = muscleGroupsQuery.data ?? []
  const items = exercisesQuery.data?.items ?? []
  const totalPages = exercisesQuery.data?.totalPages ?? 0
  const totalItems = exercisesQuery.data?.totalItems ?? 0
  const selected = detailQuery.data

  const getMuscleName = (slug: string) =>
    muscleGroups.find((m) => m.slug === slug)?.name ?? formatEnum(slug)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exercise Library"
        subtitle="Explore FitUs-authored movements and create private custom exercises backed by PostgreSQL."
        actions={
          <Button variant="lime" onClick={openCreateForm}>
            <Plus className="h-4 w-4" />
            Custom Exercise
          </Button>
        }
      />

      {/* Search & Filters */}
      <Card className="p-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              placeholder="Search exercises by name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
              aria-label="Search exercises"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as 'ALL' | ExerciseCategoryApi)
              setPage(0)
            }}
            className="h-11 rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none md:col-span-2"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : formatEnum(c)}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by equipment"
            value={equipment}
            onChange={(e) => {
              setEquipment(e.target.value as 'ALL' | EquipmentApi)
              setPage(0)
            }}
            className="h-11 rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none md:col-span-3"
          >
            {EQUIPMENT_FILTERS.map((eq) => (
              <option key={eq} value={eq}>
                {eq === 'ALL' ? 'All Equipment' : formatEnum(eq)}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by difficulty"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value as 'ALL' | DifficultyApi)
              setPage(0)
            }}
            className="h-11 rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none md:col-span-2"
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d === 'ALL' ? 'All Levels' : formatEnum(d)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => {
              setMuscle('all')
              setPage(0)
            }}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all',
              muscle === 'all'
                ? 'border-lime bg-lime text-lime-ink'
                : 'border-border-subtle bg-recessed text-secondary hover:border-border-strong hover:text-primary',
            )}
          >
            All Muscles
          </button>
          {muscleGroups.map((m) => (
            <button
              key={m.slug}
              type="button"
              onClick={() => {
                setMuscle(m.slug)
                setPage(0)
              }}
              className={cn(
                'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all',
                muscle === m.slug
                  ? 'border-lime bg-lime text-lime-ink'
                  : 'border-border-subtle bg-recessed text-secondary hover:border-border-strong hover:text-primary',
              )}
            >
              {m.name}
            </button>
          ))}
        </div>
      </Card>

      {/* Results Header */}
      {!exercisesQuery.isLoading && !exercisesQuery.isError && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span className="tabular-nums">
            Showing <strong className="text-primary">{items.length}</strong> of{' '}
            <strong className="text-primary">{totalItems}</strong> exercises
          </span>
          {(debouncedQuery || muscle !== 'all' || category !== 'ALL' || equipment !== 'ALL' || difficulty !== 'ALL') && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-semibold text-lime hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {/* Results Grid */}
      {exercisesQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={i} className="h-60" />
          ))}
        </div>
      ) : exercisesQuery.isError ? (
        <ErrorStateCard
          title="Could not load exercises"
          description="Verify that the FitUs backend is running and try again."
          onRetry={() => void exercisesQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No matching exercises"
          description="Try clearing your search or switching muscle group, category, and equipment filters."
          actionLabel="Reset Filters"
          onAction={resetFilters}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((ex) => {
              const primaryLabel = ex.primaryMuscles[0]
                ? getMuscleName(ex.primaryMuscles[0])
                : 'General'
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(ex.id)
                    setDetailTab('overview')
                  }}
                  className="group text-left rounded-card border border-border-subtle bg-surface p-3.5 transition-all hover:border-lime/40 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
                >
                  <ExerciseVisual muscle={primaryLabel} />
                  <div className="mt-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-primary group-hover:text-lime transition-colors line-clamp-1">
                        {ex.name}
                      </h3>
                      <Badge variant={ex.isSystem ? 'default' : 'solidLime'} className="text-[10px] shrink-0">
                        {ex.isSystem ? formatEnum(ex.difficulty) : 'Custom'}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="lime">{primaryLabel}</Badge>
                      <Badge variant="purple">{formatEnum(ex.equipment)}</Badge>
                    </div>

                    <div className="flex items-center justify-between border-t border-border-subtle pt-2 text-[11px] text-muted tabular-nums">
                      <span>{formatEnum(ex.category)}</span>
                      <span>{formatEnum(ex.trackingType)}</span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-card border border-border-subtle bg-surface px-4 py-3">
              <Button
                variant="surface"
                size="sm"
                disabled={page === 0 || exercisesQuery.isFetching}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="text-xs font-medium text-secondary tabular-nums">
                Page <strong className="text-primary">{page + 1}</strong> of{' '}
                <strong className="text-primary">{totalPages}</strong>
              </span>
              <Button
                variant="surface"
                size="sm"
                disabled={page + 1 >= totalPages || exercisesQuery.isFetching}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}

      {/* Exercise Detail Dialog */}
      <Dialog open={Boolean(selectedId)} onOpenChange={(o) => !o && setSelectedId(null)}>
        <DialogContent className="max-w-xl">
          {detailQuery.isLoading ? (
            <div className="space-y-3 py-4">
              <SkeletonCard className="h-8" />
              <SkeletonCard className="h-40" />
            </div>
          ) : detailQuery.isError || !selected ? (
            <ErrorStateCard
              title="Exercise details unavailable"
              description="Could not load this exercise."
              onRetry={() => void detailQuery.refetch()}
            />
          ) : (
            <>
              <DialogHeader>
                <div className="flex items-start justify-between gap-3 pr-6">
                  <div>
                    <DialogTitle>{selected.name}</DialogTitle>
                    <DialogDescription className="mt-1">
                      {formatEnum(selected.category)} • {formatEnum(selected.equipment)} •{' '}
                      {formatEnum(selected.difficulty)}
                    </DialogDescription>
                  </div>
                  <Badge variant={selected.isSystem ? 'default' : 'solidLime'}>
                    {selected.isSystem ? 'System' : 'Custom'}
                  </Badge>
                </div>
              </DialogHeader>

              <ExerciseVisual
                muscle={selected.primaryMuscles[0] ? getMuscleName(selected.primaryMuscles[0]) : 'General'}
                className="h-40 mb-4"
              />

              <div className="flex items-center gap-5 border-b border-border-subtle mb-4">
                {(['overview', 'muscles', 'instructions', '3d'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDetailTab(t)}
                    className={cn(
                      'relative pb-2 text-xs font-semibold capitalize transition-colors',
                      detailTab === t ? 'text-lime' : 'text-secondary hover:text-primary',
                    )}
                  >
                    {t === '3d' ? '3D Demo' : t}
                    {detailTab === t && (
                      <span className="absolute bottom-0 inset-x-0 h-0.5 bg-lime rounded-full" />
                    )}
                  </button>
                ))}
              </div>

              {detailTab === 'overview' && (
                <div className="space-y-3 text-xs">
                  {selected.description && (
                    <p className="text-secondary leading-relaxed">{selected.description}</p>
                  )}
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                      <p className="font-bold text-primary">{formatEnum(selected.movementPattern)}</p>
                      <p className="text-[10px] text-muted mt-0.5">Pattern</p>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                      <p className="font-bold text-lime">
                        {selected.primaryMuscles[0] ? getMuscleName(selected.primaryMuscles[0]) : '—'}
                      </p>
                      <p className="text-[10px] text-muted mt-0.5">Primary</p>
                    </div>
                    <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                      <p className="font-bold text-primary">{formatEnum(selected.trackingType)}</p>
                      <p className="text-[10px] text-muted mt-0.5">Tracking</p>
                    </div>
                  </div>
                  {selected.tips && (
                    <div className="rounded-xl border border-lime/20 bg-lime-soft/40 p-3">
                      <p className="font-bold text-lime mb-0.5">Form Tip</p>
                      <p className="text-secondary leading-relaxed">{selected.tips}</p>
                    </div>
                  )}
                  <p className="text-[11px] text-muted">
                    Source: {selected.source}
                    {selected.licenseNote ? ` • ${selected.licenseNote}` : ''}
                  </p>
                </div>
              )}

              {detailTab === 'muscles' && (
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="text-muted uppercase text-[10px] mb-1">Primary Muscles</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.primaryMuscles.length ? (
                        selected.primaryMuscles.map((slug) => (
                          <Badge key={slug} variant="lime">{getMuscleName(slug)}</Badge>
                        ))
                      ) : (
                        <span className="text-secondary">Not specified</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-muted uppercase text-[10px] mb-1">Secondary Muscles</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selected.secondaryMuscles.length ? (
                        selected.secondaryMuscles.map((slug) => (
                          <Badge key={slug} variant="purple">{getMuscleName(slug)}</Badge>
                        ))
                      ) : (
                        <span className="text-secondary">Targeted isolation</span>
                      )}
                    </div>
                  </div>
                  {selected.metValue != null && (
                    <p className="text-secondary tabular-nums">
                      Reference MET value: <strong className="text-primary">{selected.metValue}</strong> (used only for optional workout calorie estimates).
                    </p>
                  )}
                </div>
              )}

              {detailTab === '3d' && (
                <Suspense
                  fallback={
                    <div className="h-56 animate-pulse rounded-xl border border-border-subtle bg-recessed flex items-center justify-center text-xs text-muted">
                      Loading 3D demonstrator...
                    </div>
                  }
                >
                  <LazyExercise3DViewer
                    exerciseSlug={selected.slug}
                    exerciseName={selected.name}
                    primaryMuscles={selected.primaryMuscles}
                    secondaryMuscles={selected.secondaryMuscles}
                  />
                </Suspense>
              )}

              {detailTab === 'instructions' && (
                <div className="space-y-2 text-xs text-secondary leading-relaxed">
                  {selected.instructions ? (
                    <ol className="space-y-2 list-decimal list-inside">
                      {selected.instructions
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((step, i) => (
                          <li key={i}>{step.replace(/^\d+\.\s*/, '')}</li>
                        ))}
                    </ol>
                  ) : (
                    <p className="text-muted">No instructions recorded for this exercise.</p>
                  )}
                </div>
              )}

              {!selected.isSystem && (
                <div className="mt-5 flex items-center justify-end gap-2 border-t border-border-subtle pt-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setArchiveTarget(selected)}
                    className="text-danger hover:bg-danger/10 hover:text-danger"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </Button>
                  <Button variant="surface" size="sm" onClick={() => openEditForm(selected)}>
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Custom Exercise Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-lime" />
              {editingExercise ? 'Edit Custom Exercise' : 'Create Custom Exercise'}
            </DialogTitle>
            <DialogDescription>
              Custom exercises are private to your account. System exercises remain read-only.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="ex-name">Exercise Name *</Label>
                <Input
                  id="ex-name"
                  placeholder="e.g., Landmine Press"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="ex-cat">Category</Label>
                <select
                  id="ex-cat"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as ExerciseCategoryApi)}
                  className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                >
                  {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <option key={c} value={c}>{formatEnum(c)}</option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="ex-eq">Equipment</Label>
                <select
                  id="ex-eq"
                  value={formEquipment}
                  onChange={(e) => setFormEquipment(e.target.value as EquipmentApi)}
                  className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                >
                  {EQUIPMENT_FILTERS.filter((eq) => eq !== 'ALL').map((eq) => (
                    <option key={eq} value={eq}>{formatEnum(eq)}</option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="ex-diff">Difficulty</Label>
                <select
                  id="ex-diff"
                  value={formDifficulty}
                  onChange={(e) => setFormDifficulty(e.target.value as DifficultyApi)}
                  className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                >
                  {DIFFICULTIES.filter((d) => d !== 'ALL').map((d) => (
                    <option key={d} value={d}>{formatEnum(d)}</option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="ex-track">Tracking Type</Label>
                <select
                  id="ex-track"
                  value={trackingType}
                  onChange={(e) => setTrackingType(e.target.value as TrackingTypeApi)}
                  className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                >
                  {TRACKING_TYPES.map((tt) => (
                    <option key={tt} value={tt}>{formatEnum(tt)}</option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="ex-pattern">Movement Pattern</Label>
                <Input
                  id="ex-pattern"
                  placeholder="e.g., Push, Pull, Hinge"
                  value={movementPattern}
                  onChange={(e) => setMovementPattern(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="ex-met">MET Estimate (optional)</Label>
                <Input
                  id="ex-met"
                  type="number"
                  step="0.5"
                  min="1"
                  max="25"
                  value={metValue}
                  onChange={(e) => setMetValue(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="ex-desc">Description</Label>
              <Textarea
                id="ex-desc"
                placeholder="Brief summary of the movement..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            <div>
              <Label htmlFor="ex-inst">Instructions (one step per line)</Label>
              <Textarea
                id="ex-inst"
                placeholder={'Set up with feet shoulder-width apart.\nBrace your core and drive smoothly.'}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="ex-tips">Form Tips</Label>
              <Input
                id="ex-tips"
                placeholder="Keep your shoulders packed and control the eccentric."
                value={tips}
                onChange={(e) => setTips(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Primary Muscles</Label>
              <div className="flex flex-wrap gap-1.5">
                {muscleGroups.map((m) => {
                  const active = primaryMuscles.includes(m.slug)
                  return (
                    <button
                      key={`p-${m.slug}`}
                      type="button"
                      onClick={() => toggleMuscleSelection(m.slug, 'primary')}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                        active
                          ? 'border-lime bg-lime text-lime-ink'
                          : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                      )}
                    >
                      {m.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Secondary Muscles</Label>
              <div className="flex flex-wrap gap-1.5">
                {muscleGroups.map((m) => {
                  const active = secondaryMuscles.includes(m.slug)
                  return (
                    <button
                      key={`s-${m.slug}`}
                      type="button"
                      onClick={() => toggleMuscleSelection(m.slug, 'secondary')}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                        active
                          ? 'border-purple bg-purple text-white'
                          : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                      )}
                    >
                      {m.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="lime" disabled={saveMutation.isPending}>
                {saveMutation.isPending
                  ? 'Saving...'
                  : editingExercise
                    ? 'Save Changes'
                    : 'Create Exercise'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Archive Confirmation Dialog */}
      <Dialog open={Boolean(archiveTarget)} onOpenChange={(o) => !o && setArchiveTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive Custom Exercise?</DialogTitle>
            <DialogDescription>
              &ldquo;{archiveTarget?.name}&rdquo; will be hidden from search results. Existing workout history referencing it will remain intact.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setArchiveTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="surface"
              disabled={archiveMutation.isPending}
              onClick={() => archiveTarget && archiveMutation.mutate(archiveTarget.id)}
              className="border-danger/40 text-danger hover:bg-danger/10"
            >
              {archiveMutation.isPending ? 'Archiving...' : 'Archive Exercise'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
