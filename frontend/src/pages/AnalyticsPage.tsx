import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Clock, Dumbbell, Flame, Trophy } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ErrorStateCard, SkeletonCard } from '@/components/common/States'
import { WeightProgressCard } from '@/features/analytics/WeightProgressCard'
import { StrengthProgressCard } from '@/features/analytics/StrengthProgressCard'
import { WorkoutFrequencyVolumeCard } from '@/features/analytics/WorkoutFrequencyVolumeCard'
import { MuscleDistributionCard } from '@/features/analytics/MuscleDistributionCard'
import { InsightsCard } from '@/features/analytics/InsightsCard'
import { fitusApi, type AnalyticsPeriod } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, formatDuration, formatNumber, formatWeight } from '@/lib/utils'

const PERIODS: Array<{ value: AnalyticsPeriod; label: string }> = [
  { value: '7D', label: '7D' },
  { value: '30D', label: '30D' },
  { value: '90D', label: '90D' },
  { value: '1Y', label: '1Y' },
  { value: 'ALL', label: 'ALL' },
]

export function AnalyticsPage() {
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)
  const [tab, setTab] = useState<'overview' | 'strength' | 'body' | 'workouts'>('overview')
  const [period, setPeriod] = useState<AnalyticsPeriod>('30D')

  const overviewQuery = useQuery({
    queryKey: queryKeys.analytics.overview(period),
    queryFn: ({ signal }) => fitusApi.analytics.overview(period, signal),
    staleTime: 60_000,
  })

  const overview = overviewQuery.data

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress & Analytics"
        subtitle="Live insights derived from your completed workouts, working sets, body weight history, and active goals."
        actions={
          <div
            className="inline-flex rounded-xl border border-border-subtle bg-surface p-1"
            role="group"
            aria-label="Analytics period selector"
          >
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPeriod(p.value)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  period === p.value ? 'bg-lime text-lime-ink' : 'text-secondary hover:text-primary',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Underline Tabs */}
      <div className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-border-subtle">
        {(['overview', 'strength', 'body', 'workouts'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'relative shrink-0 pb-3 text-sm font-semibold capitalize transition-colors',
              tab === t ? 'text-lime' : 'text-secondary hover:text-primary',
            )}
          >
            {t}
            {tab === t && (
              <span className="absolute bottom-0 inset-x-0 h-0.5 rounded-full bg-lime" />
            )}
          </button>
        ))}
      </div>

      {/* Live Overview KPI Strip */}
      {overviewQuery.isLoading ? (
        <SkeletonCard className="h-32" />
      ) : overviewQuery.isError || !overview ? (
        <ErrorStateCard
          title="Could not load analytics overview"
          description="Other analytics sections below remain available independently."
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : (
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-primary">
              Summary ({period === 'ALL' ? 'All Time' : `Last ${period}`})
            </h2>
            <Badge variant="lime" className="tabular-nums">
              {overview.currentDailyStreak}d streak (best {overview.longestDailyStreak}d)
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5 sm:divide-x sm:divide-border-subtle tabular-nums">
            {[
              { icon: Dumbbell, label: 'Workouts', value: formatNumber(overview.completedWorkouts), color: 'text-lime' },
              { icon: Clock, label: 'Total Time', value: formatDuration(overview.totalDurationSeconds), color: 'text-purple-bright' },
              { icon: Dumbbell, label: 'Working Vol.', value: formatWeight(overview.totalVolumeKg, unitSystem), color: 'text-primary' },
              { icon: Flame, label: 'Est. Calories', value: overview.estimatedCaloriesKcal != null ? `~${formatNumber(overview.estimatedCaloriesKcal)}` : '—', color: 'text-amber-accent' },
              { icon: Trophy, label: 'Personal Records', value: formatNumber(overview.personalRecordCount), color: 'text-emerald-accent' },
            ].map(({ icon: Icon, label, value, color }, idx) => (
              <div key={label} className={cn('flex flex-col items-center text-center', idx > 0 && 'sm:pl-4')}>
                <Icon className={cn('h-4 w-4 mb-1.5', color)} />
                <span className="text-lg font-extrabold text-primary">{value}</span>
                <span className="text-[11px] text-muted">{label}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {(tab === 'overview' || tab === 'workouts') && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <WorkoutFrequencyVolumeCard period={period} />
          </div>
          <div className="lg:col-span-5">
            <MuscleDistributionCard period={period} />
          </div>
        </div>
      )}

      {(tab === 'overview' || tab === 'strength') && (
        <StrengthProgressCard period={period} />
      )}

      {(tab === 'overview' || tab === 'body') && (
        <WeightProgressCard period={period} />
      )}

      {tab === 'overview' && <InsightsCard />}
    </div>
  )
}
