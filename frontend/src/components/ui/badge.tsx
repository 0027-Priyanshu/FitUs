import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
  {
    variants: {
      variant: {
        default: 'bg-elevated text-secondary border border-border-subtle',
        lime: 'bg-lime-soft text-lime border border-lime/25',
        purple: 'bg-purple-soft text-purple-bright border border-purple/30',
        emerald: 'bg-emerald-accent/15 text-emerald-accent border border-emerald-accent/25',
        amber: 'bg-amber-accent/15 text-amber-accent border border-amber-accent/25',
        danger: 'bg-danger/15 text-danger border border-danger/30',
        solidLime: 'bg-lime text-lime-ink',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
