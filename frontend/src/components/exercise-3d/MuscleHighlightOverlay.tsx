import { Info } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface MuscleHighlightOverlayProps {
  primaryMuscles: string[]
  secondaryMuscles: string[]
  breathingCue?: string | null
}

function formatSlug(slug: string): string {
  return slug
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
}

/**
 * Educational target-muscle legend aligned with the Phase 14.6 red activation palette:
 * - Primary: #FF3030
 * - Secondary: #FF8585
 */
export function MuscleHighlightOverlay({
  primaryMuscles,
  secondaryMuscles,
  breathingCue,
}: MuscleHighlightOverlayProps) {
  return (
    <div className="space-y-2.5 rounded-xl border border-border-subtle bg-recessed p-3 text-xs">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF3030] shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-semibold text-secondary">Primary:</span>
          {primaryMuscles.length > 0 ? (
            primaryMuscles.map((m) => (
              <Badge key={m} variant="default" className="text-[10px] border-[#FF3030]/45 bg-[#FF3030]/15 text-primary">
                {formatSlug(m)}
              </Badge>
            ))
          ) : (
            <span className="text-[11px] text-muted">None mapped</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF8585] shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-semibold text-secondary">Secondary:</span>
          {secondaryMuscles.length > 0 ? (
            secondaryMuscles.map((m) => (
              <Badge key={m} variant="default" className="text-[10px] border-[#FF8585]/45 bg-[#FF8585]/15 text-primary">
                {formatSlug(m)}
              </Badge>
            ))
          ) : (
            <span className="text-[11px] text-muted">Isolation focus</span>
          )}
        </div>
      </div>

      {breathingCue && (
        <p className="text-[11px] text-secondary">
          <strong className="text-primary">Breathing cue:</strong> {breathingCue}
        </p>
      )}

      <p className="flex items-start gap-1.5 text-[10px] text-muted">
        <Info className="h-3 w-3 shrink-0 mt-0.5" />
        Educational visualization of targeted muscles — not scientifically measured EMG activation.
      </p>
    </div>
  )
}
