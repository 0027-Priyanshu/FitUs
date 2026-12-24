import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Dumbbell, Trophy } from 'lucide-react'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState, ErrorStateCard, SkeletonCard } from '@/components/common/States'
import { fitusApi, type AnalyticsPeriod } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { convertWeightValue, formatWeight } from '@/lib/utils'

const TOOLTIP_STYLE = {
  backgroundColor: '#1A1D2B',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#F5F7FA',
}

interface StrengthProgressCardProps {
  period: AnalyticsPeriod
}

export function StrengthProgressCard({ period }: StrengthProgressCardProps) {
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)
  const unitLabel = unitSystem === 'IMPERIAL' ? 'lb' : 'kg'
  const [selectedExId, setSelectedExId] = useState<string>('')

  const exercisesQuery = useQuery({
    queryKey: queryKeys.analytics.strengthExercises,
    queryFn: ({ signal }) => fitusApi.analytics.strengthExercises(signal),
    staleTime: 60_000,
  })

  useEffect(() => {
    if (!selectedExId && exercisesQuery.data && exercisesQuery.data.length > 0) {
      setSelectedExId(exercisesQuery.data[0].exerciseId)
    }
  }, [exercisesQuery.data, selectedExId])

  const progressionQuery = useQuery({
    queryKey: queryKeys.analytics.strength(selectedExId, period),
    queryFn: ({ signal }) => fitusApi.analytics.exerciseStrength(selectedExId, period, signal),
    enabled: Boolean(selectedExId),
    staleTime: 60_000,
  })

  if (exercisesQuery.isLoading) return <SkeletonCard className="h-80" />
  if (exercisesQuery.isError) {
    return (
      <ErrorStateCard
        title="Could not load strength analytics"
        onRetry={() => void exercisesQuery.refetch()}
      />
    )
  }

  const exercises = exercisesQuery.data ?? []
  if (exercises.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Strength Progression</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={Dumbbell}
            title="No completed working sets yet"
            description="Complete workout sessions with working sets (warm-ups are excluded) to unlock strength charts and PRs."
          />
        </CardContent>
      </Card>
    )
  }

  const data = progressionQuery.data
  const chartData = (data?.series ?? []).map((pt) => ({
    label: pt.date,
    e1rm: pt.estimated1RmKg != null ? Number(convertWeightValue(pt.estimated1RmKg, unitSystem).toFixed(1)) : null,
    bestWeight: pt.bestWeightKg != null ? Number(convertWeightValue(pt.bestWeightKg, unitSystem).toFixed(1)) : null,
    reps: pt.bestReps,
  }))

  return (
    <Card>
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Strength Progression</CardTitle>
          <p className="text-xs text-muted mt-0.5">
            {data?.isBodyweight
              ? 'Bodyweight movement — tracking best reps (external weight not assumed)'
              : 'Actual best weight vs. Epley estimated 1RM (reps 1–12, warm-ups excluded)'}
          </p>
        </div>

        <select
          aria-label="Select exercise for strength progression"
          value={selectedExId}
          onChange={(e) => setSelectedExId(e.target.value)}
          className="h-10 rounded-xl border border-border-subtle bg-recessed px-3 text-xs font-semibold text-primary focus:border-lime focus:outline-none sm:max-w-[240px]"
        >
          {exercises.map((ex) => (
            <option key={ex.exerciseId} value={ex.exerciseId}>
              {ex.exerciseName}
            </option>
          ))}
        </select>
      </CardHeader>

      <CardContent className="space-y-4">
        {progressionQuery.isLoading ? (
          <SkeletonCard className="h-56" />
        ) : progressionQuery.isError || !data ? (
          <ErrorStateCard
            title="Could not load exercise progression"
            onRetry={() => void progressionQuery.refetch()}
          />
        ) : data.series.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="No sessions in this period"
            description="Try expanding your date range to view historical performance for this exercise."
          />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 text-center tabular-nums">
              <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                <p className="text-lg font-extrabold text-primary">
                  {data.bestWeightKg != null ? formatWeight(data.bestWeightKg, unitSystem) : '—'}
                </p>
                <p className="text-[10px] text-muted">Best Weight</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                <p className="text-lg font-extrabold text-lime">
                  {data.bestEstimated1RmKg != null ? formatWeight(data.bestEstimated1RmKg, unitSystem) : '—'}
                </p>
                <p className="text-[10px] text-muted">Est. 1RM (Epley)</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                <p className="text-lg font-extrabold text-purple-bright">
                  {data.bestReps != null ? `${data.bestReps}` : '—'}
                </p>
                <p className="text-[10px] text-muted">Best Reps</p>
              </div>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fitusLimeStrength" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C5F82A" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#C5F82A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="label" stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  {data.isBodyweight ? (
                    <Area
                      type="monotone"
                      dataKey="reps"
                      stroke="#C5F82A"
                      strokeWidth={2.2}
                      fill="url(#fitusLimeStrength)"
                      name="Best Reps"
                    />
                  ) : (
                    <>
                      <Area
                        type="monotone"
                        dataKey="e1rm"
                        stroke="#C5F82A"
                        strokeWidth={2.2}
                        fill="url(#fitusLimeStrength)"
                        name={`Est. 1RM (${unitLabel})`}
                      />
                      <Area
                        type="monotone"
                        dataKey="bestWeight"
                        stroke="#7C5CFF"
                        strokeWidth={1.8}
                        fill="none"
                        name={`Actual Weight (${unitLabel})`}
                      />
                    </>
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {data.personalRecords.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {data.personalRecords.map((pr) => (
                  <Badge key={pr.recordType} variant="lime" className="gap-1.5 tabular-nums">
                    <Trophy className="h-3 w-3" />
                    {pr.recordType.replace(/_/g, ' ')}:{' '}
                    {formatWeight(pr.value, unitSystem)} ({pr.achievedDate})
                  </Badge>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
