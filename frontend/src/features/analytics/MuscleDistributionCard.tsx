import { useQuery } from '@tanstack/react-query'
import { Layers } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, ErrorStateCard, SkeletonCard } from '@/components/common/States'
import { fitusApi, type AnalyticsPeriod } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'

const PALETTE = ['#C5F82A', '#7C5CFF', '#34D399', '#F59E0B', '#38BDF8', '#FB7185', '#A78BFA', '#94A3B8']

const TOOLTIP_STYLE = {
  backgroundColor: '#1A1D2B',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#F5F7FA',
}

interface MuscleDistributionCardProps {
  period: AnalyticsPeriod
}

export function MuscleDistributionCard({ period }: MuscleDistributionCardProps) {
  const query = useQuery({
    queryKey: queryKeys.analytics.muscles(period),
    queryFn: ({ signal }) => fitusApi.analytics.muscles(period, signal),
    staleTime: 60_000,
  })

  if (query.isLoading) return <SkeletonCard className="h-80" />
  if (query.isError) {
    return (
      <ErrorStateCard
        title="Could not load muscle distribution"
        onRetry={() => void query.refetch()}
      />
    )
  }

  const data = query.data
  if (!data || data.muscles.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Muscle Focus</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={Layers}
            title="No muscle data yet"
            description="Complete working sets to view weighted primary (1.0) and secondary (0.5) muscle attribution."
          />
        </CardContent>
      </Card>
    )
  }

  const chartData = data.muscles.slice(0, 8).map((m, idx) => ({
    name: m.name,
    value: m.weightedSets,
    percentage: m.percentage,
    primarySets: m.primarySets,
    secondarySets: m.secondarySets,
    color: PALETTE[idx % PALETTE.length],
  }))

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Muscle Focus</CardTitle>
          <p className="text-xs text-muted mt-0.5 tabular-nums">
            {data.totalWeightedSets} weighted working sets (primary=1.0, secondary=0.5)
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="h-48 w-48 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                  stroke="none"
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="flex-1 w-full space-y-2 text-xs">
            {chartData.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-secondary truncate">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  {item.name}
                  <span className="text-[10px] text-muted tabular-nums">
                    ({item.primarySets}P / {item.secondarySets}S)
                  </span>
                </span>
                <span className="font-bold text-primary tabular-nums">{item.percentage}%</span>
              </div>
            ))}
          </div>
        </div>
        {!data.sufficientData && (
          <p className="text-[11px] text-muted">
            Log more working sets before interpreting training balance patterns.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
