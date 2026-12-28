import { Pause, Play, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CameraPreset, PlaybackSpeed } from './animationRegistry'
import { cn } from '@/lib/utils'

interface ExercisePlaybackControlsProps {
  playing: boolean
  speed: PlaybackSpeed
  cameraView: CameraPreset
  disabled?: boolean
  onTogglePlay: () => void
  onReplay: () => void
  onSpeedChange: (speed: PlaybackSpeed) => void
  onCameraChange: (view: CameraPreset) => void
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 1.5]
const VIEWS: Array<{ value: CameraPreset; label: string }> = [
  { value: 'front', label: 'Front' },
  { value: 'side', label: 'Side' },
  { value: 'back', label: 'Back' },
]

export function ExercisePlaybackControls({
  playing,
  speed,
  cameraView,
  disabled = false,
  onTogglePlay,
  onReplay,
  onSpeedChange,
  onCameraChange,
}: ExercisePlaybackControlsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-recessed px-3 py-2">
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="lime"
          disabled={disabled}
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause animation' : 'Play animation'}
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          {playing ? 'Pause' : 'Play'}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="surface"
          disabled={disabled}
          onClick={onReplay}
          aria-label="Replay animation"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="Playback speed">
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={disabled}
            onClick={() => onSpeedChange(s)}
            className={cn(
              'rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors tabular-nums disabled:opacity-50',
              speed === s ? 'bg-purple text-white' : 'bg-surface text-secondary hover:text-primary',
            )}
          >
            {s}x
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="Camera angle">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            disabled={disabled}
            onClick={() => onCameraChange(v.value)}
            className={cn(
              'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50',
              cameraView === v.value ? 'bg-lime text-lime-ink' : 'bg-surface text-secondary hover:text-primary',
            )}
          >
            {v.label}
          </button>
        ))}
      </div>
    </div>
  )
}
