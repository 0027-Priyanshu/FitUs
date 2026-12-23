import { useMemo, useState } from 'react'
import { Dumbbell, Search, Trophy } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/card'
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
import { EmptyState } from '@/components/common/States'
import { MOCK_EXERCISES, MUSCLE_GROUPS } from '@/data/exercises'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, formatWeight } from '@/lib/utils'
import type { Exercise } from '@/types'

const EQUIPMENT_FILTERS = ['All', 'Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell']

export function ExercisesPage() {
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState<string>('All')
  const [equipment, setEquipment] = useState<string>('All')
  const [selected, setSelected] = useState<Exercise | null>(null)
  const [detailTab, setDetailTab] = useState<'overview' | 'muscles' | 'instructions'>('overview')

  const filtered = useMemo(
    () =>
      MOCK_EXERCISES.filter((ex) => {
        const q = search.trim().toLowerCase()
        const matchQ =
          !q ||
          ex.name.toLowerCase().includes(q) ||
          ex.primaryMuscle.toLowerCase().includes(q) ||
          ex.equipment.toLowerCase().includes(q)
        const matchM = muscle === 'All' || ex.primaryMuscle === muscle
        const matchE = equipment === 'All' || ex.equipment === equipment
        return matchQ && matchM && matchE
      }),
    [search, muscle, equipment],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exercise Library"
        subtitle="Browse curated movements by target muscle, equipment, and difficulty. Phase 4 expands this to 80–120 original/licensed exercises."
        showSampleTag
      />

      {/* Search & Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              placeholder="Search exercises, muscles, or equipment..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filter by equipment"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            className="h-11 rounded-xl border border-border-subtle bg-recessed px-3.5 text-sm text-primary focus:border-lime focus:outline-none sm:w-44"
          >
            {EQUIPMENT_FILTERS.map((eq) => (
              <option key={eq} value={eq}>
                {eq === 'All' ? 'All Equipment' : eq}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {MUSCLE_GROUPS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMuscle(m)}
              className={cn(
                'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all',
                muscle === m
                  ? 'border-lime bg-lime text-lime-ink'
                  : 'border-border-subtle bg-recessed text-secondary hover:border-border-strong hover:text-primary',
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </Card>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No matching exercises"
          description="Try clearing your search or switching muscle group and equipment filters."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('')
            setMuscle('All')
            setEquipment('All')
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                setSelected(ex)
                setDetailTab('overview')
              }}
              className="group text-left rounded-card border border-border-subtle bg-surface p-3.5 transition-all hover:border-lime/40 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <ExerciseVisual muscle={ex.primaryMuscle} />
              <div className="mt-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-primary group-hover:text-lime transition-colors line-clamp-1">
                    {ex.name}
                  </h3>
                  <Badge variant="default" className="text-[10px] shrink-0">
                    {ex.difficulty}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="lime">{ex.primaryMuscle}</Badge>
                  <Badge variant="purple">{ex.equipment}</Badge>
                </div>

                <div className="flex items-center justify-between border-t border-border-subtle pt-2 text-[11px] text-muted tabular-nums">
                  <span>
                    {/[a-zA-Z]/.test(ex.repRange) ? ex.repRange : `${ex.repRange} reps`}
                  </span>
                  {ex.personalBestKg ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      <Trophy className="h-3 w-3 text-amber-accent" />
                      {formatWeight(ex.personalBestKg, unitSystem)}
                    </span>
                  ) : (
                    <span>{ex.category}</span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Exercise Detail Dialog (Reference Image 2 Structure) */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        {selected && (
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{selected.name}</DialogTitle>
              <DialogDescription>
                {selected.category} • {selected.equipment} • {selected.difficulty}
              </DialogDescription>
            </DialogHeader>

            <ExerciseVisual muscle={selected.primaryMuscle} className="h-40 mb-4" />

            <div className="flex items-center gap-5 border-b border-border-subtle mb-4">
              {(['overview', 'muscles', 'instructions'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDetailTab(t)}
                  className={cn(
                    'relative pb-2 text-xs font-semibold capitalize transition-colors',
                    detailTab === t ? 'text-lime' : 'text-secondary hover:text-primary',
                  )}
                >
                  {t}
                  {detailTab === t && (
                    <span className="absolute bottom-0 inset-x-0 h-0.5 bg-lime rounded-full" />
                  )}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                    <p className="font-bold text-primary">{selected.movementPattern}</p>
                    <p className="text-[10px] text-muted mt-0.5">Pattern</p>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                    <p className="font-bold text-lime">{selected.primaryMuscle}</p>
                    <p className="text-[10px] text-muted mt-0.5">Primary</p>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                    <p className="font-bold text-primary tabular-nums">{selected.repRange}</p>
                    <p className="text-[10px] text-muted mt-0.5">Rep Range</p>
                  </div>
                </div>
                <div className="rounded-xl border border-lime/20 bg-lime-soft/40 p-3">
                  <p className="font-bold text-lime mb-0.5">Form Tip</p>
                  <p className="text-secondary leading-relaxed">{selected.tips}</p>
                </div>
              </div>
            )}

            {detailTab === 'muscles' && (
              <div className="space-y-3 text-xs">
                <div>
                  <p className="text-muted uppercase text-[10px] mb-1">Primary Target</p>
                  <Badge variant="lime">{selected.primaryMuscle}</Badge>
                </div>
                <div>
                  <p className="text-muted uppercase text-[10px] mb-1">Secondary Targets</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.secondaryMuscles.length ? (
                      selected.secondaryMuscles.map((m) => (
                        <Badge key={m} variant="purple">{m}</Badge>
                      ))
                    ) : (
                      <span className="text-secondary">Targeted isolation</span>
                    )}
                  </div>
                </div>
                <p className="text-secondary">
                  Estimated energy expenditure: ~{selected.estimatedCaloriesPerMin} kcal/min (formula estimate).
                </p>
              </div>
            )}

            {detailTab === 'instructions' && (
              <ol className="space-y-2 list-decimal list-inside text-xs text-secondary leading-relaxed">
                {selected.instructions.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
