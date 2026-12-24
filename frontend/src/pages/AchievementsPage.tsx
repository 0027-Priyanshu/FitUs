import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, ShieldCheck, Trophy } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { AchievementBadge } from '@/components/gamification/AchievementBadge'
import { StreakPills } from '@/components/common/StreakPills'
import { EmptyState, ErrorStateCard, SkeletonCard } from '@/components/common/States'
import { fitusApi, type AchievementItemDto } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { cn, formatNumber } from '@/lib/utils'
import type { Achievement } from '@/types'

const TIERS = ['ALL', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM'] as const
const CATEGORIES = ['ALL', 'GETTING_STARTED', 'STREAK', 'WORKOUTS', 'VOLUME', 'STRENGTH', 'CONSISTENCY'] as const

function toBadgeModel(item: AchievementItemDto): Achievement {
  return {
    id: item.id,
    code: item.slug,
    title: item.title,
    description: item.description,
    category: (item.category === 'VOLUME' || item.category === 'GETTING_STARTED'
      ? 'WORKOUTS'
      : item.category) as Achievement['category'],
    tier: item.tier,
    badgeShape: item.tier === 'PLATINUM' || item.tier === 'GOLD' ? 'shield' : 'hexagon',
    accent: item.accent,
    centerLabel: item.targetValue >= 1000 ? `${Math.round(item.targetValue / 1000)}K` : String(item.targetValue),
    xpReward: item.xpReward,
    progress: item.currentProgress,
    target: item.targetValue,
    unit: item.metricType === 'TOTAL_VOLUME_KG' ? 'kg' : '',
    unlocked: item.unlocked,
    unlockedAt: item.unlockedAt ? item.unlockedAt.slice(0, 10) : undefined,
  }
}

export function AchievementsPage() {
  const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'locked'>('all')
  const [tierFilter, setTierFilter] = useState<string>('ALL')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [selected, setSelected] = useState<AchievementItemDto | null>(null)
  const [ledgerPage, setLedgerPage] = useState(0)

  const summaryQuery = useQuery({
    queryKey: queryKeys.gamification.summary,
    queryFn: ({ signal }) => fitusApi.gamification.summary(signal),
    staleTime: 30_000,
  })

  const achievementsQuery = useQuery({
    queryKey: queryKeys.gamification.achievements(categoryFilter, tierFilter),
    queryFn: ({ signal }) =>
      fitusApi.gamification.achievements(
        { category: categoryFilter, tier: tierFilter },
        signal,
      ),
    staleTime: 30_000,
  })

  const ledgerQuery = useQuery({
    queryKey: queryKeys.gamification.xpLedger(ledgerPage, 10),
    queryFn: ({ signal }) => fitusApi.gamification.xpLedger(ledgerPage, 10, signal),
    staleTime: 30_000,
  })

  const filtered = useMemo(() => {
    const list = achievementsQuery.data ?? []
    return list.filter((a) => {
      if (statusFilter === 'unlocked' && !a.unlocked) return false
      if (statusFilter === 'locked' && a.unlocked) return false
      return true
    })
  }, [achievementsQuery.data, statusFilter])

  const summary = summaryQuery.data
  const nextMilestone = (achievementsQuery.data ?? []).find((a) => !a.unlocked)
  const ledger = ledgerQuery.data

  return (
    <div className="space-y-6">
      <PageHeader
        title="Achievements & Gamification"
        subtitle="Server-verified XP, levels, dual streaks, and hexagonal milestone badges backed by PostgreSQL."
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-purple/25 bg-purple-soft/40 p-3.5 text-xs text-secondary">
        <ShieldCheck className="h-4 w-4 text-purple-bright shrink-0 mt-0.5" />
        <span>
          <strong className="text-primary">Server-Authoritative:</strong> XP and badges are awarded exclusively via the transactional outbox processor from real completed workouts—never directly by the client, and earned badges are never silently revoked.
        </span>
      </div>

      {/* Level, XP & Dual Streak Hero */}
      {summaryQuery.isLoading ? (
        <SkeletonCard className="h-36" />
      ) : summaryQuery.isError || !summary ? (
        <ErrorStateCard
          title="Could not load gamification summary"
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : (
        <Card className="hero-aurora border-border-strong p-5 sm:p-6">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-lime to-purple text-2xl font-extrabold text-canvas shadow-glow-purple tabular-nums">
                  {summary.currentLevel}
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted">
                    Current Fitness Level
                  </p>
                  <p className="text-xl font-bold text-primary tabular-nums">
                    {formatNumber(summary.totalXp)} Lifetime XP
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-lime via-emerald-accent to-purple transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, summary.levelProgressPct))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-secondary tabular-nums">
                  <span>{summary.unlockedCount} / {summary.totalAchievements} Badges Unlocked</span>
                  <span>
                    {formatNumber(Math.max(0, summary.xpRequiredForNextLevel - summary.xpInCurrentLevel))} XP to Level {summary.currentLevel + 1}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3 lg:items-end">
              <StreakPills
                dailyStreak={summary.currentDailyStreak}
                weeklyStreak={summary.currentWeeklyStreak}
              />
              {nextMilestone && (
                <div className="w-full max-w-sm rounded-xl border border-border-subtle bg-recessed/90 p-3 flex items-center gap-3">
                  <Trophy className="h-4 w-4 text-lime shrink-0" />
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="font-semibold text-primary truncate">
                      Next Up: {nextMilestone.title}
                    </p>
                    <p className="text-[11px] text-muted tabular-nums">
                      {formatNumber(nextMilestone.currentProgress)} / {formatNumber(nextMilestone.targetValue)} • +{nextMilestone.xpReward} XP
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-border-subtle bg-surface p-1 self-start">
          {(['all', 'unlocked', 'locked'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={cn(
                'rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors',
                statusFilter === s ? 'bg-lime text-lime-ink' : 'text-secondary hover:text-primary',
              )}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="h-9 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-medium text-primary focus:border-lime focus:outline-none"
          >
            {TIERS.map((t) => (
              <option key={t} value={t}>{t === 'ALL' ? 'All Tiers' : t}</option>
            ))}
          </select>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-medium text-primary focus:border-lime focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c === 'ALL' ? 'All Categories' : c.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Glowing Hexagonal Badge Grid */}
      {achievementsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={i} className="h-60" />
          ))}
        </div>
      ) : achievementsQuery.isError ? (
        <ErrorStateCard
          title="Could not load achievements"
          onRetry={() => void achievementsQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No matching achievements"
          description="Try switching status, tier, or category filters."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((ach) => (
            <button
              key={ach.id}
              type="button"
              onClick={() => setSelected(ach)}
              className={cn(
                'group flex flex-col items-center rounded-card border bg-gradient-to-b from-surface to-recessed p-5 text-center transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime',
                ach.unlocked
                  ? ach.accent === 'lime'
                    ? 'border-lime/25 hover:border-lime/60'
                    : 'border-purple/30 hover:border-purple-bright/60'
                  : 'border-border-subtle opacity-85 hover:opacity-100',
              )}
            >
              <AchievementBadge achievement={toBadgeModel(ach)} size="md" />

              <div className="mt-3 flex items-center gap-1.5">
                <Badge
                  variant={
                    ach.tier === 'PLATINUM'
                      ? 'purple'
                      : ach.tier === 'GOLD'
                        ? 'amber'
                        : ach.tier === 'SILVER'
                          ? 'default'
                          : 'emerald'
                  }
                  className="text-[9px]"
                >
                  {ach.tier}
                </Badge>
                <span className="text-[10px] font-semibold text-muted tabular-nums">
                  +{ach.xpReward} XP
                </span>
              </div>

              <h3 className="mt-2 text-sm font-bold text-primary">{ach.title}</h3>
              <p className="mt-1 text-[11px] text-secondary line-clamp-2 min-h-[32px]">
                {ach.description}
              </p>

              <div className="mt-3 w-full space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                  <div
                    className={cn('h-full rounded-full transition-all', ach.unlocked ? 'bg-lime' : 'bg-purple')}
                    style={{ width: `${Math.min(100, Math.max(0, ach.progressPct))}%` }}
                  />
                </div>
                <p className="text-[10px] text-muted tabular-nums">
                  {ach.unlocked && ach.unlockedAt
                    ? `Unlocked ${ach.unlockedAt.slice(0, 10)}`
                    : `${formatNumber(ach.currentProgress)} / ${formatNumber(ach.targetValue)} (${ach.progressPct}%)`}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Paginated XP History Ledger */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-primary">XP History Ledger</h2>
            <p className="text-xs text-muted">Immutable audit trail of earned XP and adjustments.</p>
          </div>
        </div>

        {ledgerQuery.isLoading ? (
          <SkeletonCard className="h-28" />
        ) : ledgerQuery.isError ? (
          <ErrorStateCard title="Could not load XP ledger" onRetry={() => void ledgerQuery.refetch()} />
        ) : (ledger?.items ?? []).length === 0 ? (
          <p className="text-xs text-muted py-4 text-center">
            No XP entries yet. Complete a workout to earn your first +50 XP!
          </p>
        ) : (
          <>
            <div className="divide-y divide-border-subtle text-xs">
              {(ledger?.items ?? []).map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary truncate">{entry.description}</p>
                    <p className="text-[10px] text-muted tabular-nums">
                      {entry.createdAt.slice(0, 10)} • {entry.sourceType.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'font-bold tabular-nums shrink-0',
                      entry.xpDelta >= 0 ? 'text-lime' : 'text-danger',
                    )}
                  >
                    {entry.xpDelta >= 0 ? `+${entry.xpDelta}` : entry.xpDelta} XP
                  </span>
                </div>
              ))}
            </div>

            {ledger && ledger.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
                <Button
                  size="sm"
                  variant="surface"
                  disabled={ledgerPage === 0}
                  onClick={() => setLedgerPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </Button>
                <span className="text-xs text-secondary tabular-nums">
                  Page {ledgerPage + 1} of {ledger.totalPages}
                </span>
                <Button
                  size="sm"
                  variant="surface"
                  disabled={ledgerPage + 1 >= ledger.totalPages}
                  onClick={() => setLedgerPage((p) => Math.min(ledger.totalPages - 1, p + 1))}
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Detail Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        {selected && (
          <DialogContent className="text-center">
            <DialogHeader className="text-center pr-0">
              <div className="mx-auto mb-3">
                <AchievementBadge achievement={toBadgeModel(selected)} size="lg" animated />
              </div>
              <DialogTitle>{selected.title}</DialogTitle>
              <DialogDescription>{selected.description}</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums mb-4">
              <div className="rounded-xl border border-border-subtle bg-recessed p-2.5">
                <p className="text-[10px] text-muted uppercase">Tier</p>
                <p className="font-bold text-primary mt-0.5">{selected.tier}</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-recessed p-2.5">
                <p className="text-[10px] text-muted uppercase">Reward</p>
                <p className="font-bold text-lime mt-0.5">+{selected.xpReward} XP</p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-recessed p-2.5">
                <p className="text-[10px] text-muted uppercase">Status</p>
                <p className="font-bold text-purple-bright mt-0.5">
                  {selected.unlocked ? 'Unlocked' : 'In Progress'}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-muted tabular-nums">
              Progress: {formatNumber(selected.currentProgress)} / {formatNumber(selected.targetValue)}
              {selected.unlockedAt ? ` • Earned ${selected.unlockedAt.slice(0, 10)}` : ''}
            </p>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
