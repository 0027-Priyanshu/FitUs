import { useMemo, useState } from 'react'
import { ShieldCheck, Sparkles, Trophy } from 'lucide-react'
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
import { MOCK_ACHIEVEMENTS } from '@/data/achievements'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, formatNumber } from '@/lib/utils'
import type { Achievement, AchievementCategory, AchievementTier } from '@/types'

const TIERS: Array<'ALL' | AchievementTier> = ['ALL', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM']
const CATEGORIES: Array<'ALL' | AchievementCategory> = [
  'ALL',
  'STREAK',
  'WORKOUTS',
  'CALORIES',
  'STRENGTH',
  'CONSISTENCY',
  'NUTRITION',
]

export function AchievementsPage() {
  const profile = useFitUsStore((s) => s.profile)
  const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'locked'>('all')
  const [tierFilter, setTierFilter] = useState<'ALL' | AchievementTier>('ALL')
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AchievementCategory>('ALL')
  const [selected, setSelected] = useState<Achievement | null>(null)
  const [previewUnlock, setPreviewUnlock] = useState<Achievement | null>(null)

  const unlockedCount = MOCK_ACHIEVEMENTS.filter((a) => a.unlocked).length
  const nextMilestone = MOCK_ACHIEVEMENTS.find((a) => !a.unlocked)

  const filtered = useMemo(
    () =>
      MOCK_ACHIEVEMENTS.filter((a) => {
        if (statusFilter === 'unlocked' && !a.unlocked) return false
        if (statusFilter === 'locked' && a.unlocked) return false
        if (tierFilter !== 'ALL' && a.tier !== tierFilter) return false
        if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false
        return true
      }),
    [statusFilter, tierFilter, categoryFilter],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Achievements & Gamification"
        subtitle="Track milestones, tiers, XP, and dual streaks. Server-side validation & XP awarding connect in Phase 6."
        showSampleTag
        actions={
          <Button
            variant="purple"
            size="sm"
            onClick={() => setPreviewUnlock(MOCK_ACHIEVEMENTS[1])}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Preview Unlock Animation
          </Button>
        }
      />

      {/* Server-Authority Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-purple/25 bg-purple-soft/40 p-3.5 text-xs text-secondary">
        <ShieldCheck className="h-4 w-4 text-purple-bright shrink-0 mt-0.5" />
        <span>
          <strong className="text-primary">Fair Play Architecture:</strong> The frontend never unlocks achievements or awards XP directly. In Phase 6, all badges and XP are verified server-side from real workout, PR, and nutrition events—and earned badges are never silently revoked.
        </span>
      </div>

      {/* Level, XP & Dual Streak Hero */}
      <Card className="hero-aurora border-border-strong p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-lime to-purple text-2xl font-extrabold text-canvas shadow-glow-purple tabular-nums">
                {profile.level}
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted">
                  Current Fitness Level (Sample)
                </p>
                <p className="text-xl font-bold text-primary tabular-nums">
                  {formatNumber(profile.totalXp)} / {formatNumber(profile.nextLevelXp)} XP
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-lime via-emerald-accent to-purple"
                  style={{ width: `${Math.min(100, (profile.totalXp / profile.nextLevelXp) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-secondary tabular-nums">
                <span>{unlockedCount} / {MOCK_ACHIEVEMENTS.length} Badges Unlocked</span>
                <span>{profile.nextLevelXp - profile.totalXp} XP to Level {profile.level + 1}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3 lg:items-end">
            <StreakPills
              dailyStreak={profile.dailyStreakCurrent}
              weeklyStreak={profile.weeklyStreakCurrent}
            />
            {nextMilestone && (
              <div className="w-full max-w-sm rounded-xl border border-border-subtle bg-recessed/90 p-3 flex items-center gap-3">
                <Trophy className="h-4 w-4 text-lime shrink-0" />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-semibold text-primary truncate">
                    Next Up: {nextMilestone.title}
                  </p>
                  <p className="text-[11px] text-muted tabular-nums">
                    {nextMilestone.progress} / {nextMilestone.target} {nextMilestone.unit} • +{nextMilestone.xpReward} XP
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>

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
            onChange={(e) => setTierFilter(e.target.value as 'ALL' | AchievementTier)}
            className="h-9 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-medium text-primary focus:border-lime focus:outline-none"
          >
            {TIERS.map((t) => (
              <option key={t} value={t}>{t === 'ALL' ? 'All Tiers' : t}</option>
            ))}
          </select>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | AchievementCategory)}
            className="h-9 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-medium text-primary focus:border-lime focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c === 'ALL' ? 'All Categories' : c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Glowing Hexagonal Badge Grid (Reference Image 1 Identity) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((ach) => {
          const pct = Math.min(100, Math.round((ach.progress / ach.target) * 100))
          return (
            <button
              key={ach.id}
              type="button"
              onClick={() => setSelected(ach)}
              className={cn(
                'group flex flex-col items-center rounded-card border bg-gradient-to-b from-surface to-recessed p-5 text-center transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime',
                ach.unlocked
                  ? ach.accent === 'lime'
                    ? 'border-lime/25 hover:border-lime/60'
                    : ach.accent === 'purple' || ach.accent === 'dual'
                      ? 'border-purple/30 hover:border-purple-bright/60'
                      : 'border-border-strong hover:border-lime/40'
                  : 'border-border-subtle opacity-85 hover:opacity-100',
              )}
            >
              <AchievementBadge achievement={ach} size="md" />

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
                    className={cn(
                      'h-full rounded-full transition-all',
                      ach.unlocked ? 'bg-lime' : 'bg-purple',
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-[10px] text-muted tabular-nums">
                  {ach.unlocked
                    ? `Unlocked ${ach.unlockedAt}`
                    : `${formatNumber(ach.progress)} / ${formatNumber(ach.target)} ${ach.unit} (${pct}%)`}
                </p>
              </div>
            </button>
          )
        })}
      </div>

      {/* Detail Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        {selected && (
          <DialogContent className="text-center">
            <DialogHeader className="text-center pr-0">
              <div className="mx-auto mb-3">
                <AchievementBadge achievement={selected} size="lg" animated />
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

            <p className="text-[11px] text-muted">
              Progress: {formatNumber(selected.progress)} / {formatNumber(selected.target)} {selected.unit}
              {selected.unlockedAt ? ` • Earned ${selected.unlockedAt}` : ''}
            </p>
          </DialogContent>
        )}
      </Dialog>

      {/* Unlock Animation Preview Dialog */}
      <Dialog open={Boolean(previewUnlock)} onOpenChange={(o) => !o && setPreviewUnlock(null)}>
        {previewUnlock && (
          <DialogContent className="text-center border-lime/35 shadow-glow-lime">
            <DialogHeader className="text-center pr-0">
              <Badge variant="lime" className="mx-auto mb-2">UI Animation Preview Only</Badge>
              <div className="mx-auto my-4">
                <AchievementBadge achievement={previewUnlock} size="lg" animated />
              </div>
              <DialogTitle className="text-2xl">{previewUnlock.title}!</DialogTitle>
              <DialogDescription>
                Sample unlock reveal showing how verified server-triggered milestones will feel in Phase 6.
              </DialogDescription>
            </DialogHeader>
            <Button variant="lime" onClick={() => setPreviewUnlock(null)} className="w-full">
              Close Preview
            </Button>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
