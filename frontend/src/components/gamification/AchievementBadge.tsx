import { Award, Check, Lock, Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import type { Achievement } from '@/types'
import { cn } from '@/lib/utils'

interface AchievementBadgeProps {
  achievement: Achievement
  size?: 'sm' | 'md' | 'lg'
  animated?: boolean
  className?: string
}

const ACCENT_STYLES: Record<
  Achievement['accent'],
  { stroke: string; stroke2: string; glow: string; text: string; bg: string }
> = {
  lime: {
    stroke: '#C5F82A',
    stroke2: '#75C900',
    glow: 'rgba(197, 248, 42, 0.42)',
    text: '#C5F82A',
    bg: 'rgba(197, 248, 42, 0.14)',
  },
  purple: {
    stroke: '#9B7DFF',
    stroke2: '#6C47FF',
    glow: 'rgba(124, 92, 255, 0.45)',
    text: '#B9A3FF',
    bg: 'rgba(124, 92, 255, 0.16)',
  },
  emerald: {
    stroke: '#2CE87A',
    stroke2: '#0F9F58',
    glow: 'rgba(44, 232, 122, 0.38)',
    text: '#5BF59B',
    bg: 'rgba(44, 232, 122, 0.14)',
  },
  amber: {
    stroke: '#FDE047',
    stroke2: '#C26C0A',
    glow: 'rgba(251, 191, 36, 0.38)',
    text: '#FDE047',
    bg: 'rgba(251, 191, 36, 0.14)',
  },
  dual: {
    stroke: '#C5F82A',
    stroke2: '#8B5CF6',
    glow: 'rgba(155, 125, 255, 0.46)',
    text: '#E4FF85',
    bg: 'rgba(139, 92, 246, 0.18)',
  },
}

const SIZE_MAP = {
  sm: { box: 'h-16 w-16', label: 'text-base', icon: 'h-3 w-3' },
  md: { box: 'h-24 w-24', label: 'text-2xl', icon: 'h-3.5 w-3.5' },
  lg: { box: 'h-32 w-32', label: 'text-3xl', icon: 'h-4 w-4' },
}

/**
 * Glowing scalloped hexagon / shield emblem faithful to Reference Image 1
 * (`Streak 7 Days` neon lime hexagon + `Burn 10k Calories` electric purple hexagon).
 */
export function AchievementBadge({
  achievement,
  size = 'md',
  animated = false,
  className,
}: AchievementBadgeProps) {
  const gradId = `badge-grad-${achievement.id}-${size}`
  const isLocked = !achievement.unlocked
  const palette = isLocked
    ? {
        stroke: '#3A4154',
        stroke2: '#232836',
        glow: 'rgba(0,0,0,0)',
        text: '#6C7388',
        bg: 'rgba(255,255,255,0.03)',
      }
    : ACCENT_STYLES[achievement.accent]

  const dim = SIZE_MAP[size]

  const hexOuter =
    'M50 4 L58 10 L69 9 L75 18 L86 22 L87 33 L94 42 L91 53 L94 64 L86 73 L82 84 L71 86 L62 94 L50 92 L38 94 L29 86 L18 84 L14 73 L6 64 L9 53 L6 42 L13 33 L14 22 L25 18 L31 9 L42 10 Z'
  const hexInner = 'M50 16 L80 33 L80 67 L50 84 L20 67 L20 33 Z'
  const shieldOuter =
    'M50 5 L86 18 V49 C86 71 70 86 50 95 C30 86 14 71 14 49 V18 Z'
  const shieldInner =
    'M50 15 L77 25 V49 C77 65 65 77 50 84 C35 77 23 65 23 49 V25 Z'

  const outerPath = achievement.badgeShape === 'hexagon' ? hexOuter : shieldOuter
  const innerPath = achievement.badgeShape === 'hexagon' ? hexInner : shieldInner

  return (
    <motion.div
      initial={animated ? { scale: 0.7, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      className={cn(
        'relative inline-flex items-center justify-center shrink-0 select-none',
        dim.box,
        className,
      )}
    >
      {!isLocked && (
        <div
          className="pointer-events-none absolute inset-1 rounded-full blur-xl"
          style={{ backgroundColor: palette.glow }}
          aria-hidden="true"
        />
      )}

      <svg
        viewBox="0 0 100 100"
        className="relative z-10 h-full w-full drop-shadow-lg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.stroke} />
            <stop offset="100%" stopColor={palette.stroke2} />
          </linearGradient>
        </defs>

        <path
          d={outerPath}
          fill="#10121C"
          stroke={`url(#${gradId})`}
          strokeWidth={isLocked ? 2.5 : 3.5}
          strokeLinejoin="round"
        />
        <path
          d={innerPath}
          fill={palette.bg}
          stroke={`url(#${gradId})`}
          strokeOpacity={isLocked ? 0.35 : 0.75}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {!isLocked && (
          <>
            <circle cx="24" cy="18" r="1.6" fill={palette.stroke} opacity="0.9" />
            <circle cx="77" cy="19" r="1.4" fill={palette.stroke2} opacity="0.9" />
            <circle cx="84" cy="76" r="1.5" fill={palette.stroke} opacity="0.8" />
            <circle cx="17" cy="74" r="1.2" fill={palette.stroke2} opacity="0.7" />
          </>
        )}
      </svg>

      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center">
        {isLocked ? (
          <Lock className={cn('text-muted mb-0.5', size === 'sm' ? 'h-4 w-4' : 'h-5 w-5')} />
        ) : (
          <span
            className={cn(
              'font-extrabold tracking-tight tabular-nums leading-none',
              dim.label,
            )}
            style={{ color: palette.text }}
          >
            {achievement.centerLabel}
          </span>
        )}
        <span className="mt-1 flex items-center gap-0.5 opacity-80" style={{ color: palette.text }}>
          {isLocked ? (
            <span className="text-[10px] font-bold tabular-nums">{achievement.centerLabel}</span>
          ) : achievement.tier === 'PLATINUM' ? (
            <Sparkles className={dim.icon} />
          ) : achievement.unlocked ? (
            <Award className={dim.icon} />
          ) : (
            <Check className={dim.icon} />
          )}
        </span>
      </div>
    </motion.div>
  )
}
