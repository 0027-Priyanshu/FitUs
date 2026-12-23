import { CalendarCheck2, Flame } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StreakPillsProps {
  dailyStreak: number
  weeklyStreak: number
  compact?: boolean
  className?: string
}

export function StreakPills({
  dailyStreak,
  weeklyStreak,
  compact = false,
  className,
}: StreakPillsProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <div
        className="inline-flex items-center gap-2 rounded-2xl border border-amber-accent/25 bg-elevated/90 px-3 py-1.5"
        title="Consecutive daily workout streak (bridges planned rest days)"
      >
        <Flame className="h-4 w-4 text-amber-accent shrink-0" />
        <div className={cn('leading-tight', compact && 'flex items-baseline gap-1')}>
          {!compact && (
            <span className="block text-[10px] font-medium uppercase tracking-wider text-muted">
              Daily Streak
            </span>
          )}
          <span className="text-xs font-bold text-primary tabular-nums">
            {dailyStreak} {dailyStreak === 1 ? 'day' : 'days'}
          </span>
        </div>
      </div>

      <div
        className="inline-flex items-center gap-2 rounded-2xl border border-purple/30 bg-elevated/90 px-3 py-1.5"
        title="Consecutive weeks meeting your weekly workout target"
      >
        <CalendarCheck2 className="h-4 w-4 text-purple-bright shrink-0" />
        <div className={cn('leading-tight', compact && 'flex items-baseline gap-1')}>
          {!compact && (
            <span className="block text-[10px] font-medium uppercase tracking-wider text-muted">
              Weekly Goal
            </span>
          )}
          <span className="text-xs font-bold text-primary tabular-nums">
            {weeklyStreak} {weeklyStreak === 1 ? 'wk' : 'wks'}
          </span>
        </div>
      </div>
    </div>
  )
}
