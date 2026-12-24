import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Flame,
  History,
  Trash2,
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
import { EmptyState, ErrorStateCard, SkeletonCard } from '@/components/common/States'
import {
  fitusApi,
  type WorkoutHistorySummaryDto,
  type WorkoutPlanSummaryDto,
} from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, formatDuration, formatWeight } from '@/lib/utils'

interface WorkoutHistoryTabProps {
  plans: WorkoutPlanSummaryDto[]
}

export function WorkoutHistoryTab({ plans }: WorkoutHistoryTabProps) {
  const queryClient = useQueryClient()
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [planFilter, setPlanFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('COMPLETED')
  const [page, setPage] = useState(0)
  const pageSize = 10

  const [detailId, setDetailId] = useState<string | null>(null)
  const [editTarget, setEditTarget] = useState<WorkoutHistorySummaryDto | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editRating, setEditRating] = useState<number>(4)
  const [deleteTarget, setDeleteTarget] = useState<WorkoutHistorySummaryDto | null>(null)

  const params = {
    from: fromDate || undefined,
    to: toDate || undefined,
    planId: planFilter || undefined,
    status: statusFilter || 'COMPLETED',
    page,
    size: pageSize,
  }

  const historyQuery = useQuery({
    queryKey: queryKeys.workouts.history(params),
    queryFn: ({ signal }) => fitusApi.workoutSessions.history(params, signal),
    placeholderData: (prev) => prev,
  })

  const detailQuery = useQuery({
    queryKey: queryKeys.workouts.sessionDetail(detailId ?? ''),
    queryFn: ({ signal }) => fitusApi.workoutSessions.get(detailId!, signal),
    enabled: Boolean(detailId),
  })

  const updateMutation = useMutation({
    mutationFn: () =>
      fitusApi.workoutSessions.updateHistory(editTarget!.id, {
        title: editTitle.trim() || undefined,
        notes: editNotes.trim(),
        rating: editRating,
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['workout-sessions', 'history'] })
      queryClient.setQueryData(queryKeys.workouts.sessionDetail(updated.id), updated)
      setEditTarget(null)
      pushToast({ title: 'Workout session updated', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to update session'
      pushToast({ title: 'Update failed', description: msg, variant: 'danger' })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fitusApi.workoutSessions.deleteHistory(id),
    onSuccess: (_, id) => {
      void queryClient.invalidateQueries({ queryKey: ['workout-sessions', 'history'] })
      if (detailId === id) setDetailId(null)
      setDeleteTarget(null)
      pushToast({ title: 'Session removed from history', variant: 'lime' })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to delete session'
      pushToast({ title: 'Delete failed', description: msg, variant: 'danger' })
    },
  })

  const openEdit = (item: WorkoutHistorySummaryDto) => {
    setEditTarget(item)
    setEditTitle(item.title)
    setEditNotes(item.notes ?? '')
    setEditRating(item.rating ?? 4)
  }

  const resetFilters = () => {
    setFromDate('')
    setToDate('')
    setPlanFilter('')
    setStatusFilter('COMPLETED')
    setPage(0)
  }

  const items = historyQuery.data?.items ?? []
  const totalPages = historyQuery.data?.totalPages ?? 0
  const totalItems = historyQuery.data?.totalItems ?? 0
  const detail = detailQuery.data

  // Group detail sets by exerciseNameSnapshot
  const groupedDetailSets = (detail?.sets ?? []).reduce<Record<string, NonNullable<typeof detail>['sets']>>(
    (acc, s) => {
      const key = s.exerciseNameSnapshot
      if (!acc[key]) acc[key] = []
      acc[key].push(s)
      return acc
    },
    {},
  )

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <Label htmlFor="hist-from" className="text-[11px]">From Date</Label>
            <Input
              id="hist-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(0)
              }}
              className="h-10 text-xs"
            />
          </div>
          <div>
            <Label htmlFor="hist-to" className="text-[11px]">To Date</Label>
            <Input
              id="hist-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(0)
              }}
              className="h-10 text-xs"
            />
          </div>
          <div>
            <Label htmlFor="hist-plan" className="text-[11px]">Workout Plan</Label>
            <select
              id="hist-plan"
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value)
                setPage(0)
              }}
              className="flex h-10 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-xs text-primary focus:border-lime focus:outline-none"
            >
              <option value="">All Plans</option>
              {plans.filter((p) => !p.isTemplate).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="hist-status" className="text-[11px]">Status</Label>
            <select
              id="hist-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(0)
              }}
              className="flex h-10 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-xs text-primary focus:border-lime focus:outline-none"
            >
              <option value="COMPLETED">Completed</option>
              <option value="ABANDONED">Abandoned</option>
              <option value="ALL">All Statuses</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button variant="ghost" size="sm" onClick={resetFilters} className="w-full h-10">
              Reset Filters
            </Button>
          </div>
        </div>
      </Card>

      {/* Results */}
      {historyQuery.isLoading ? (
        <div className="space-y-3">
          <SkeletonCard className="h-24" />
          <SkeletonCard className="h-24" />
          <SkeletonCard className="h-24" />
        </div>
      ) : historyQuery.isError ? (
        <ErrorStateCard
          title="Could not load workout history"
          description="Verify your connection and try again."
          onRetry={() => void historyQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={History}
          title="No workout sessions found"
          description="Complete a workout session or adjust your date and status filters."
          actionLabel={fromDate || toDate || planFilter || statusFilter !== 'COMPLETED' ? 'Reset Filters' : undefined}
          onAction={fromDate || toDate || planFilter || statusFilter !== 'COMPLETED' ? resetFilters : undefined}
        />
      ) : (
        <>
          <div className="text-xs text-muted tabular-nums">
            Showing <strong className="text-primary">{items.length}</strong> of{' '}
            <strong className="text-primary">{totalItems}</strong> sessions
          </div>

          <div className="space-y-3">
            {items.map((item) => (
              <Card key={item.id} hover className="p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setDetailId(item.id)}
                    className="text-left space-y-1 flex-1 min-w-0 focus:outline-none"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-primary hover:text-lime transition-colors truncate">
                        {item.title}
                      </h3>
                      <Badge variant={item.status === 'COMPLETED' ? 'lime' : 'default'}>
                        {item.status}
                      </Badge>
                      {item.rating != null && (
                        <Badge variant="purple">{item.rating}/5</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted tabular-nums">
                      {item.localDate} • {item.exerciseCount} exercises • {item.completedSetCount} sets completed
                    </p>
                  </button>

                  <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                    <div className="grid grid-cols-3 gap-4 text-xs tabular-nums">
                      <div>
                        <p className="text-muted text-[10px] uppercase">Duration</p>
                        <p className="font-bold text-primary">{formatDuration(item.durationSeconds)}</p>
                      </div>
                      <div>
                        <p className="text-muted text-[10px] uppercase">Volume</p>
                        <p className="font-bold text-lime">{formatWeight(item.totalVolumeKg, unitSystem)}</p>
                      </div>
                      <div>
                        <p className="text-muted text-[10px] uppercase">Est. kcal</p>
                        <p className="font-bold text-purple-bright">
                          {item.estimatedCaloriesKcal != null ? `~${item.estimatedCaloriesKcal}` : '—'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="surface"
                        size="sm"
                        onClick={() => setDetailId(item.id)}
                      >
                        Details
                      </Button>
                      {item.status === 'COMPLETED' && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${item.title}`}
                          onClick={() => openEdit(item)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                      )}
                      {(item.status === 'COMPLETED' || item.status === 'ABANDONED') && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${item.title}`}
                          onClick={() => setDeleteTarget(item)}
                          className="text-secondary hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-card border border-border-subtle bg-surface px-4 py-3">
              <Button
                variant="surface"
                size="sm"
                disabled={page === 0 || historyQuery.isFetching}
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
                disabled={page + 1 >= totalPages || historyQuery.isFetching}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}

      {/* Detail Modal */}
      <Dialog open={Boolean(detailId)} onOpenChange={(o) => !o && setDetailId(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {detailQuery.isLoading ? (
            <SkeletonCard className="h-48" />
          ) : detailQuery.isError || !detail ? (
            <ErrorStateCard title="Session details unavailable" onRetry={() => void detailQuery.refetch()} />
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>{detail.title}</DialogTitle>
                <DialogDescription className="flex items-center gap-2 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-lime" />
                  {detail.localDate} • {formatDuration(detail.durationSeconds)} • {detail.status}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-base font-extrabold text-lime">{formatDuration(detail.durationSeconds)}</p>
                  <p className="text-[10px] text-muted">Active Duration</p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-base font-extrabold text-primary">{formatWeight(detail.totalVolumeKg, unitSystem)}</p>
                  <p className="text-[10px] text-muted">Working Vol.</p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-base font-extrabold text-purple-bright flex items-center justify-center gap-1">
                    <Flame className="h-3.5 w-3.5" />
                    {detail.estimatedCaloriesKcal != null ? `~${detail.estimatedCaloriesKcal}` : '—'}
                  </p>
                  <p className="text-[10px] text-muted">Est. kcal</p>
                </div>
              </div>

              {detail.notes && (
                <p className="rounded-xl border border-border-subtle bg-recessed p-3 text-xs text-secondary">
                  {detail.notes}
                </p>
              )}

              <div className="space-y-3">
                {Object.entries(groupedDetailSets).map(([exerciseName, sets]) => (
                  <div key={exerciseName} className="rounded-xl border border-border-subtle bg-recessed p-3 space-y-2">
                    <p className="text-xs font-bold text-primary">{exerciseName}</p>
                    <div className="divide-y divide-border-subtle text-xs tabular-nums">
                      {sets.map((s) => (
                        <div key={s.id} className="flex items-center justify-between py-1.5">
                          <span className="text-muted">
                            Set {s.setOrder} • {s.setType}
                          </span>
                          <span className={cn(s.isCompleted ? 'text-primary font-semibold' : 'text-muted')}>
                            {s.weightKg != null ? `${formatWeight(s.weightKg, unitSystem)}` : '—'} × {s.reps ?? 0} reps
                            {s.rpe != null ? ` • RPE ${s.rpe}` : ''}
                            {s.isCompleted ? ' ✓' : ' (skipped)'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Metadata Modal */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Workout Summary</DialogTitle>
            <DialogDescription>
              Only title, notes, and rating can be edited. Recorded sets and snapshots remain preserved.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="eh-title">Title</Label>
              <Input
                id="eh-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
            </div>
            <div>
              <Label>Rating (1–5)</Label>
              <div className="flex gap-2 mt-1">
                {[1, 2, 3, 4, 5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setEditRating(r)}
                    className={cn(
                      'h-9 w-9 rounded-lg border text-xs font-bold transition-colors',
                      editRating === r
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
              <Label htmlFor="eh-notes">Notes</Label>
              <Textarea
                id="eh-notes"
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditTarget(null)}>Cancel</Button>
              <Button
                variant="lime"
                disabled={!editTitle.trim() || updateMutation.isPending}
                onClick={() => updateMutation.mutate()}
              >
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Session from History?</DialogTitle>
            <DialogDescription>
              &ldquo;{deleteTarget?.title}&rdquo; ({deleteTarget?.localDate}) will be soft-deleted from your workout history.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="surface"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              className="border-danger/40 text-danger hover:bg-danger/10"
            >
              {deleteMutation.isPending ? 'Removing...' : 'Remove Session'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
