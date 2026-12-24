import { useQuery } from '@tanstack/react-query'
import { Scale, Target } from 'lucide-react'
import {
  Area,
  AreaChart,
  ReferenceLine,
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

interface WeightProgressCardProps {
  period: AnalyticsPeriod
}

export function WeightProgressCard({ period }: WeightProgressCardProps) {
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)
  const unitLabel = unitSystem === 'IMPERIAL' ? 'lb' : 'kg'

  const bodyQuery = useQuery({
    queryKey: queryKeys.analytics.body(period),
    queryFn: ({ signal }) => fitusApi.analytics.body(period, signal),
    staleTime: 60_000,
  })

  if (bodyQuery.isLoading) return <SkeletonCard className="h-80" />
  if (bodyQuery.isError) {
    return (
      <ErrorStateCard
        title="Could not load body progress"
        onRetry={() => void bodyQuery.refetch()}
      />
    )
  }

  const data = bodyQuery.data
  if (!data || data.series.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Body Weight Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={Scale}
            title="No weight entries in this period"
            description="Record weight measurements in your profile to track trends and goal progress."
          />
        </CardContent>
      </Card>
    )
  }

  const chartData = data.series.map((pt) => ({
    label: pt.date,
    weight: Number(convertWeightValue(pt.weightKg, unitSystem).toFixed(1)),
    bodyFat: pt.bodyFatPct,
  }))
  const goalTarget =
    data.goalProgress?.targetWeightKg != null
      ? Number(convertWeightValue(data.goalProgress.targetWeightKg, unitSystem).toFixed(1))
      : null

  return (
    <Card>
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Body Weight Progress</CardTitle>
          <div className="mt-1 flex flex-wrap items-baseline gap-2 tabular-nums">
            {data.currentWeightKg != null && (
              <span className="text-2xl font-extrabold text-primary">
                {formatWeight(data.currentWeightKg, unitSystem)}
              </span>
            )}
            {data.periodChangeKg != null && (
              <Badge variant={data.periodChangeKg <= 0 ? 'lime' : 'purple'}>
                {data.periodChangeKg > 0 ? '+' : ''}
                {convertWeightValue(data.periodChangeKg, unitSystem).toFixed(1)} {unitLabel} ({period})
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] tabular-nums">
          {data.change7dKg != null && (
            <span className="rounded-lg border border-border-subtle bg-recessed px-2.5 py-1 text-secondary">
              7d: <strong className="text-primary">{data.change7dKg > 0 ? '+' : ''}{convertWeightValue(data.change7dKg, unitSystem).toFixed(1)} {unitLabel}</strong>
            </span>
          )}
          {data.change30dKg != null && (
            <span className="rounded-lg border border-border-subtle bg-recessed px-2.5 py-1 text-secondary">
              30d: <strong className="text-primary">{data.change30dKg > 0 ? '+' : ''}{convertWeightValue(data.change30dKg, unitSystem).toFixed(1)} {unitLabel}</strong>
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="fitusWeightGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7C5CFF" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#7C5CFF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              {goalTarget != null && (
                <ReferenceLine
                  y={goalTarget}
                  stroke="#C5F82A"
                  strokeDasharray="4 4"
                  label={{ value: `Goal ${goalTarget} ${unitLabel}`, fill: '#C5F82A', fontSize: 10, position: 'insideTopRight' }}
                />
              )}
              <Area
                type="monotone"
                dataKey="weight"
                stroke="#7C5CFF"
                strokeWidth={2.2}
                fill="url(#fitusWeightGrad)"
                name={`Weight (${unitLabel})`}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {!data.sufficientData && (
          <p className="text-[11px] text-muted">
            Log at least two entries on different dates to see a reliable weight trend.
          </p>
        )}

        {data.goalProgress && (
          <div className="rounded-xl border border-border-subtle bg-recessed p-3 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <Target className="h-3.5 w-3.5 text-lime" />
                {data.goalProgress.title || data.goalProgress.goalType.replace(/_/g, ' ')}
              </span>
              {data.goalProgress.targetWeightKg != null && (
                <span className="text-secondary tabular-nums">
                  Target: <strong className="text-lime">{formatWeight(data.goalProgress.targetWeightKg, unitSystem)}</strong>
                  {data.goalProgress.remainingKg != null && (
                    <> ({data.goalProgress.remainingKg > 0 ? '+' : ''}{convertWeightValue(data.goalProgress.remainingKg, unitSystem).toFixed(1)} {unitLabel} left)</>
                  )}
                </span>
              )}
            </div>
            {data.goalProgress.completionPct != null && (
              <div className="space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-lime to-purple"
                    style={{ width: `${Math.min(100, Math.max(0, data.goalProgress.completionPct))}%` }}
                  />
                </div>
                <p className="text-[10px] text-muted tabular-nums">
                  {data.goalProgress.completionPct}% toward target weight
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
