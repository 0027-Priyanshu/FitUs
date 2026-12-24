import { useQuery } from '@tanstack/react-query'
import { Activity, Flame } from 'lucide-react'
import {
  Bar,
  BarChart,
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
import { convertWeightValue, formatDuration, formatWeight } from '@/lib/utils'

const TOOLTIP_STYLE = {
  backgroundColor: '#1A1D2B',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#F5F7FA',
}

interface WorkoutFrequencyVolumeCardProps {
  period: AnalyticsPeriod
}

export function WorkoutFrequencyVolumeCard({ period }: WorkoutFrequencyVolumeCardProps) {
  const unitSystem = useFitUsStore((s) => s.profile.unitSystem)
  const unitLabel = unitSystem === 'IMPERIAL' ? 'lb' : 'kg'

  const query = useQuery({
    queryKey: queryKeys.analytics.workouts(period),
    queryFn: ({ signal }) => fitusApi.analytics.workouts(period, signal),
    staleTime: 60_000,
  })

  if (query.isLoading) return <SkeletonCard className="h-80" />
  if (query.isError) {
    return (
      <ErrorStateCard
        title="Could not load workout analytics"
        onRetry={() => void query.refetch()}
      />
    )
  }

  const data = query.data
  if (!data || !data.sufficientData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Workout Frequency &amp; Volume</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={Activity}
            title="No completed workouts in this period"
            description="Complete a workout session to track volume, duration, and consistency."
          />
        </CardContent>
      </Card>
    )
  }

  const chartData = data.series.map((b) => ({
    label: b.label,
    volume: Number(convertWeightValue(b.volumeKg, unitSystem).toFixed(0)),
    workouts: b.workoutCount,
  }))

  return (
    <Card>
      <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Workout Frequency &amp; Volume</CardTitle>
          <p className="text-xs text-muted mt-0.5 tabular-nums">
            {data.completedWorkouts} workouts • {formatDuration(data.totalDurationSeconds)} total •{' '}
            {formatWeight(data.totalVolumeKg, unitSystem)} working volume
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
          <Badge variant="lime" className="gap-1">
            <Flame className="h-3 w-3" /> {data.currentDailyStreak}d streak (best {data.longestDailyStreak}d)
          </Badge>
          <Badge variant="purple">
            This week: {data.currentWeekWorkouts}/{data.weeklyWorkoutTarget}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <XAxis dataKey="label" stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="volume" fill="#C5F82A" radius={[6, 6, 0, 0]} maxBarSize={24} name={`Volume (${unitLabel})`} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="text-[11px] text-muted tabular-nums">
          Average frequency: <strong className="text-primary">{data.averageWorkoutsPerWeek}</strong> workouts/week (warm-up sets excluded from volume).
        </p>
      </CardContent>
    </Card>
  )
}
