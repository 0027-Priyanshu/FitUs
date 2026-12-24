import { useQuery } from '@tanstack/react-query'
import { Info, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ErrorStateCard, SkeletonCard } from '@/components/common/States'
import { fitusApi } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { formatWeight } from '@/lib/utils'

export function InsightsCard() {
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)

  const query = useQuery({
    queryKey: queryKeys.analytics.insights,
    queryFn: ({ signal }) => fitusApi.analytics.insights(signal),
    staleTime: 60_000,
  })

  if (query.isLoading) return <SkeletonCard className="h-72" />
  if (query.isError || !query.data) {
    return (
      <ErrorStateCard
        title="Could not load fitness insights"
        onRetry={() => void query.refetch()}
      />
    )
  }

  const { weeklyComparison: wk, monthlyComparison: mo, insights } = query.data

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-lime" />
          <CardTitle>Progress Insights</CardTitle>
        </div>
        <Badge variant="default">Informational</Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Equivalent Period Comparison Strip */}
        <div className="grid gap-3 sm:grid-cols-2">
          {[wk, mo].map((cmp) => (
            <div key={cmp.label} className="rounded-xl border border-border-subtle bg-recessed p-3.5 space-y-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-primary">
                  {cmp.label === 'WEEKLY' ? '7D vs Prior 7D' : '30D vs Prior 30D'}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-lime">
                  {cmp.workoutDelta >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 text-amber-accent" />
                  )}
                  {cmp.workoutDelta >= 0 ? '+' : ''}{cmp.workoutDelta} workouts
                </span>
              </div>
              <p className="text-secondary">
                Volume: <strong className="text-primary">{formatWeight(cmp.currentVolumeKg, unitSystem)}</strong>{' '}
                (prior: {formatWeight(cmp.previousVolumeKg, unitSystem)})
                {cmp.volumeChangePct != null && (
                  <span className="text-purple-bright font-semibold">
                    {' '}• {cmp.volumeChangePct >= 0 ? '+' : ''}{cmp.volumeChangePct}%
                  </span>
                )}
              </p>
            </div>
          ))}
        </div>

        {/* Derived Observations */}
        <div className="space-y-2.5">
          {insights.map((ins, i) => (
            <div
              key={`${ins.type}-${i}`}
              className="rounded-xl border border-border-subtle bg-recessed/70 p-3 flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="space-y-0.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-primary">{ins.title}</span>
                  <Badge variant={ins.dataSufficiency === 'SUFFICIENT' ? 'lime' : 'default'} className="text-[10px]">
                    {ins.type === 'PLATEAU' ? 'Indicator' : ins.dataSufficiency === 'SUFFICIENT' ? 'Measured' : 'Limited data'}
                  </Badge>
                </div>
                <p className="text-[11px] text-secondary leading-relaxed">{ins.explanation}</p>
              </div>
              <div className="text-left sm:text-right shrink-0 tabular-nums">
                <p className="text-xs font-bold text-lime">{ins.metric}</p>
                <p className="text-[10px] text-muted">{ins.periodWindow}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="flex items-start gap-1.5 text-[10px] text-muted">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          Plateau and muscle-balance notes are informational indicators based solely on logged workouts, never medical or diagnostic advice.
        </p>
      </CardContent>
    </Card>
  )
}
