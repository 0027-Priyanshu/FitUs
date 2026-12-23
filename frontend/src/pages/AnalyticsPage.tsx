import { useState } from 'react'
import { Clock, Dumbbell, Flame, Trophy } from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  MUSCLE_DISTRIBUTION_DATA,
  PERSONAL_RECORDS_MOCK,
  STRENGTH_PROGRESSION_BY_EXERCISE,
  WEEKLY_ACTIVITY_SERIES,
  WEIGHT_TREND_MONTH,
  WEIGHT_TREND_QUARTER,
  WEIGHT_TREND_WEEK,
} from '@/data/analytics'
import { MOCK_WORKOUT_HISTORY } from '@/data/workouts'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, convertWeightValue, formatWeight } from '@/lib/utils'

const TOOLTIP_STYLE = {
  backgroundColor: '#1A1D2B',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#F5F7FA',
}

export function AnalyticsPage() {
  const profile = useFitUsStore((s) => s.profile)
  const unitLabel = profile.unitSystem === 'IMPERIAL' ? 'lb' : 'kg'

  const [tab, setTab] = useState<'overview' | 'strength' | 'body' | 'workouts'>('overview')
  const [period, setPeriod] = useState<'7D' | '30D' | '90D'>('30D')
  const [exerciseKey, setExerciseKey] = useState('ex-bench-press')

  const weightSeriesRaw =
    period === '7D'
      ? WEIGHT_TREND_WEEK
      : period === '30D'
        ? WEIGHT_TREND_MONTH
        : WEIGHT_TREND_QUARTER

  const weightSeries = weightSeriesRaw.map((pt) => ({
    label: pt.label,
    weight: convertWeightValue(pt.weightKg, profile.unitSystem),
  }))

  const activeStrength = STRENGTH_PROGRESSION_BY_EXERCISE[exerciseKey]
  const strengthSeries = activeStrength.series.map((pt) => ({
    label: pt.label,
    e1rm: convertWeightValue(pt.e1rmKg, profile.unitSystem),
  }))
  const latestStrength = strengthSeries[strengthSeries.length - 1]?.e1rm ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress & Analytics"
        subtitle="Sample visualizations combining workout volume, e1RM strength trends, muscle distribution, and body weight."
        showSampleTag
        actions={
          <div className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
            {(['7D', '30D', '90D'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  period === p ? 'bg-lime text-lime-ink' : 'text-secondary hover:text-primary',
                )}
              >
                {p}
              </button>
            ))}
          </div>
        }
      />

      {/* Underline Tabs (Reference Image 2 Pattern) */}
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

      {/* Unified Workout Summary Strip (Image 2 Pattern — avoids over-carding) */}
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-primary">
            Workout Summary ({period === '7D' ? 'This Week' : period === '30D' ? 'Last 30 Days' : 'Last 90 Days'})
          </h2>
          <Badge variant="default">Illustrative</Badge>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:divide-x sm:divide-border-subtle tabular-nums">
          {[
            { icon: Dumbbell, label: 'Total Workouts', value: period === '7D' ? '4' : period === '30D' ? '18' : '51', color: 'text-lime' },
            { icon: Clock, label: 'Total Time', value: period === '7D' ? '3h 45m' : period === '30D' ? '14h 20m' : '39h 10m', color: 'text-purple-bright' },
            { icon: Flame, label: 'Est. Calories', value: period === '7D' ? '1,850' : period === '30D' ? '7,640' : '21,900', color: 'text-amber-accent' },
            { icon: Trophy, label: 'Personal Records', value: period === '7D' ? '2' : period === '30D' ? '6' : '14', color: 'text-emerald-accent' },
          ].map(({ icon: Icon, label, value, color }, idx) => (
            <div key={label} className={cn('flex flex-col items-center text-center', idx > 0 && 'sm:pl-4')}>
              <Icon className={cn('h-5 w-5 mb-2', color)} />
              <span className="text-xl font-extrabold text-primary">{value}</span>
              <span className="text-[11px] text-muted">{label}</span>
            </div>
          ))}
        </div>
      </Card>

      {(tab === 'overview' || tab === 'workouts') && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Dual Lime/Purple Bar Chart (Reference Image 1 Pattern) */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <div>
                <CardTitle>Weekly Overview</CardTitle>
                <p className="text-xs text-muted mt-0.5">Training volume (t) vs. estimated calories burned</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-secondary shrink-0">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span className="h-2.5 w-2.5 rounded-full bg-lime shrink-0" /> Volume (t)
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span className="h-2.5 w-2.5 rounded-full bg-purple shrink-0" /> Est. kcal (÷50)
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={WEEKLY_ACTIVITY_SERIES.map((d) => ({
                      day: d.day,
                      volume: d.volumeK,
                      calScaled: Number((d.activeCal / 50).toFixed(1)),
                    }))}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <XAxis dataKey="day" stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="volume" fill="#C5F82A" radius={[6, 6, 0, 0]} maxBarSize={14} name="Volume (t)" />
                    <Bar dataKey="calScaled" fill="#7C5CFF" radius={[6, 6, 0, 0]} maxBarSize={14} name="Est. kcal (÷50)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Muscle Focus Donut (Reference Image 2 Pattern) */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <div>
                <CardTitle>Muscle Focus</CardTitle>
                <p className="text-xs text-muted mt-0.5">Weighted working sets distribution</p>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="h-48 w-48 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={MUSCLE_DISTRIBUTION_DATA}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {MUSCLE_DISTRIBUTION_DATA.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex-1 w-full space-y-2.5 text-xs">
                  {MUSCLE_DISTRIBUTION_DATA.map((item) => (
                    <div key={item.name} className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-secondary">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="font-bold text-primary tabular-nums">{item.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {(tab === 'overview' || tab === 'strength') && (
        <Card>
          <CardHeader className="flex-col sm:flex-row sm:items-center">
            <div>
              <CardTitle>Strength Progress</CardTitle>
              <div className="mt-1 flex flex-wrap items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-extrabold text-primary">
                  {latestStrength} {unitLabel}
                </span>
                <span className="text-xs font-semibold text-lime">
                  +{convertWeightValue(activeStrength.deltaKg, profile.unitSystem)} {unitLabel} trend (est. 1RM)
                </span>
              </div>
            </div>

            <select
              id="strength-exercise-select"
              name="strengthExercise"
              aria-label="Select exercise for strength trend"
              value={exerciseKey}
              onChange={(e) => setExerciseKey(e.target.value)}
              className="h-10 rounded-xl border border-border-subtle bg-recessed px-3 text-xs font-semibold text-primary focus:border-lime focus:outline-none"
            >
              {Object.entries(STRENGTH_PROGRESSION_BY_EXERCISE).map(([key, item]) => (
                <option key={key} value={key}>{item.name}</option>
              ))}
            </select>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={strengthSeries} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="strengthFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C5F82A" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#C5F82A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="label" stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} domain={['dataMin - 5', 'dataMax + 5']} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="e1rm"
                    stroke="#C5F82A"
                    strokeWidth={2.5}
                    fill="url(#strengthFill)"
                    dot={{ r: 4, fill: '#C5F82A', stroke: '#0B0C14', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#C5F82A' }}
                    name={`e1RM (${unitLabel})`}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {(tab === 'overview' || tab === 'body') && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <div>
                <CardTitle>Body Weight Progression</CardTitle>
                <p className="text-xs text-muted mt-0.5 tabular-nums">
                  Current: {formatWeight(profile.currentWeightKg, profile.unitSystem)} • Goal:{' '}
                  {formatWeight(profile.targetWeightKg, profile.unitSystem)}
                </p>
              </div>
              <Badge variant="purple">{period}</Badge>
            </CardHeader>
            <CardContent>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weightSeries} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7C5CFF" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#7C5CFF" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="label" stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} domain={['dataMin - 1', 'dataMax + 1']} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Area
                      type="monotone"
                      dataKey="weight"
                      stroke="#9B7DFF"
                      strokeWidth={2.5}
                      fill="url(#weightFill)"
                      dot={{ r: 3.5, fill: '#9B7DFF' }}
                      name={`Weight (${unitLabel})`}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Personal Records Strip (Reference Image 1 Pattern) */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Personal Records</CardTitle>
              <Badge variant="lime">All-Time (Sample)</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {PERSONAL_RECORDS_MOCK.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-center justify-between rounded-tile border border-border-subtle bg-recessed p-3.5"
                >
                  <div>
                    <p
                      className={cn(
                        'text-[11px] font-bold uppercase tracking-wider',
                        pr.accent === 'lime' && 'text-lime',
                        pr.accent === 'purple' && 'text-purple-bright',
                        pr.accent === 'emerald' && 'text-emerald-accent',
                      )}
                    >
                      {pr.label}
                    </p>
                    <p className="text-[11px] text-muted mt-0.5">{pr.dateLabel}</p>
                  </div>
                  <span className="text-xl font-extrabold text-primary tabular-nums">
                    {formatWeight(pr.valueKg, profile.unitSystem)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Daily Activity History */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity History</CardTitle>
          <span className="text-xs text-muted">Last 5 sample sessions</span>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-border-subtle text-[10px] uppercase tracking-wider text-muted">
                <th className="pb-2.5 font-medium">Workout</th>
                <th className="pb-2.5 font-medium">Date</th>
                <th className="pb-2.5 font-medium">Muscles</th>
                <th className="pb-2.5 font-medium">Duration</th>
                <th className="pb-2.5 font-medium">Volume</th>
                <th className="pb-2.5 text-right font-medium">Est. Burn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {MOCK_WORKOUT_HISTORY.map((item) => (
                <tr key={item.id} className="hover:bg-elevated/40">
                  <td className="py-3 font-semibold text-primary">{item.title}</td>
                  <td className="py-3 text-secondary">{item.dateLabel}</td>
                  <td className="py-3 text-secondary">{item.muscles.join(', ')}</td>
                  <td className="py-3 text-secondary">{item.durationMin} min</td>
                  <td className="py-3 font-semibold text-lime">
                    {formatWeight(item.totalVolumeKg, profile.unitSystem)}
                  </td>
                  <td className="py-3 text-right font-semibold text-purple-bright">
                    {item.estimatedCalories} kcal
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
