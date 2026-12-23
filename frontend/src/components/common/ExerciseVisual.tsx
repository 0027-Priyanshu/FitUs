import type { MuscleGroup } from '@/types'
import { cn } from '@/lib/utils'

interface ExerciseVisualProps {
  muscle: MuscleGroup
  className?: string
  compact?: boolean
}

const MUSCLE_HIGHLIGHT: Record<MuscleGroup, string> = {
  Chest: 'chest',
  Back: 'back',
  Shoulders: 'shoulders',
  Arms: 'arms',
  Legs: 'legs',
  Core: 'core',
  'Full Body': 'all',
}

/**
 * Cohesive anatomical silhouette & neon accent highlight matching Reference Image 2's
 * exercise tip visual—zero random stock photos.
 */
export function ExerciseVisual({ muscle, className, compact = false }: ExerciseVisualProps) {
  const active = MUSCLE_HIGHLIGHT[muscle]
  const fillFor = (zone: string) =>
    active === 'all' || active === zone
      ? 'var(--accent-lime)'
      : 'rgba(255,255,255,0.14)'

  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden rounded-tile border border-border-subtle bg-gradient-to-br from-elevated via-recessed to-canvas',
        compact ? 'h-16 w-16 shrink-0' : 'h-32 w-full',
        className,
      )}
    >
      <div
        className="pointer-events-none absolute h-20 w-20 rounded-full blur-2xl opacity-30"
        style={{ backgroundColor: muscle === 'Legs' || muscle === 'Back' ? 'var(--accent-purple)' : 'var(--accent-lime)' }}
      />
      <svg
        viewBox="0 0 80 104"
        className={cn('relative z-10', compact ? 'h-12 w-10' : 'h-24 w-20')}
        fill="none"
        aria-label={`${muscle} target zone`}
      >
        {/* Head */}
        <circle cx="40" cy="12" r="7" fill="rgba(255,255,255,0.22)" />
        {/* Shoulders */}
        <ellipse cx="22" cy="28" rx="6" ry="5" fill={fillFor('shoulders')} />
        <ellipse cx="58" cy="28" rx="6" ry="5" fill={fillFor('shoulders')} />
        {/* Chest / Back Torso */}
        <path
          d="M27 24H53L50 41H30L27 24Z"
          fill={active === 'back' ? fillFor('back') : fillFor('chest')}
        />
        {/* Core */}
        <path d="M30 43H50L48 58H32L30 43Z" fill={fillFor('core')} />
        {/* Arms */}
        <rect x="14" y="33" width="7" height="26" rx="3.5" fill={fillFor('arms')} />
        <rect x="59" y="33" width="7" height="26" rx="3.5" fill={fillFor('arms')} />
        {/* Legs */}
        <rect x="29" y="61" width="9" height="35" rx="4.5" fill={fillFor('legs')} />
        <rect x="42" y="61" width="9" height="35" rx="4.5" fill={fillFor('legs')} />
      </svg>
    </div>
  )
}
