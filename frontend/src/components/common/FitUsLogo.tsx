import { cn } from '@/lib/utils'

interface FitUsLogoProps {
  compact?: boolean
  className?: string
}

export function FitUsLogo({ compact = false, className }: FitUsLogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-soft ring-1 ring-lime/30">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 4.5H20L17.8 8.5H9.6L8.4 11H15.8L13.8 14.8H6.5L4.3 19.5H0.5L5 4.5Z"
            fill="var(--accent-lime)"
            transform="translate(1.5, 0)"
          />
          <circle cx="19" cy="18.2" r="2.2" fill="var(--accent-purple)" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-extrabold tracking-tight text-primary">
            Fit<span className="text-lime">Us</span>
          </span>
          <span className="text-[10px] font-medium tracking-wider text-muted uppercase">
            Your Journey
          </span>
        </div>
      )}
    </div>
  )
}
