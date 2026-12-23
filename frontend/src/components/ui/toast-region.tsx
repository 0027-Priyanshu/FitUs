import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn } from '@/lib/utils'

export function ToastRegion() {
  const toasts = useFitUsStore((s) => s.toasts)
  const dismissToast = useFitUsStore((s) => s.dismissToast)

  return (
    <div
      className="pointer-events-none fixed bottom-20 right-4 z-[70] flex w-full max-w-sm flex-col gap-2 sm:bottom-5 sm:right-5"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={cn(
              'pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border bg-surface/95 p-3.5 shadow-2xl backdrop-blur-md',
              t.variant === 'lime' && 'border-lime/40 shadow-glow-lime',
              t.variant === 'purple' && 'border-purple/40 shadow-glow-purple',
              t.variant === 'danger' && 'border-danger/40',
              (!t.variant || t.variant === 'default') && 'border-border-strong',
            )}
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-primary">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-secondary">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded-lg p-1 text-secondary hover:bg-elevated hover:text-primary"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
