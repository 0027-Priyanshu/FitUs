import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-card border border-dashed border-border-strong bg-recessed/60 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-elevated text-secondary">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-primary">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-secondary">{description}</p>
      {actionLabel && onAction && (
        <Button size="sm" variant="lime" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'h-36 animate-pulse rounded-card border border-border-subtle bg-surface',
        className,
      )}
      aria-hidden="true"
    />
  )
}

export function ErrorStateCard({
  title = 'Something went wrong',
  description = 'This section could not be rendered right now. Try refreshing.',
  onRetry,
}: {
  title?: string
  description?: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-danger/30 bg-danger/5 px-6 py-10 text-center">
      <AlertTriangle className="mb-2.5 h-6 w-6 text-danger" />
      <h3 className="text-sm font-semibold text-primary">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-secondary">{description}</p>
      {onRetry && (
        <Button variant="surface" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      )}
    </div>
  )
}
