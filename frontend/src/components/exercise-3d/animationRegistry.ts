export type CameraPreset = 'front' | 'side' | 'back'
export type PlaybackSpeed = 0.5 | 1 | 1.5

export interface ExerciseAnimationSpec {
  exerciseSlug: string
  displayName: string
  clipName: string
  defaultCamera: CameraPreset
  primaryMuscles: string[]
  secondaryMuscles: string[]
  breathingCue: string
}

/**
 * Strict 1:1 registry mapping ONLY exact seeded FitUs exercise slugs to their
 * expected skeletal AnimationClip names inside /models/fitus-athlete.glb.
 *
 * Per architecture approval:
 * - Does NOT equate walking-lunge with forward-lunge.
 * - Does NOT equate goblet-squat with bodyweight-squat.
 * - Does NOT equate ez-bar-curl with dumbbell-bicep-curl.
 */
export const EXERCISE_ANIMATION_REGISTRY: Record<string, ExerciseAnimationSpec> = {
  'standard-push-up': {
    exerciseSlug: 'standard-push-up',
    displayName: 'Standard Push-Up',
    clipName: 'standard-push-up',
    defaultCamera: 'side',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders', 'abs'],
    breathingCue: 'Inhale on the way down; exhale as you press back up.',
  },
  'jumping-jack': {
    exerciseSlug: 'jumping-jack',
    displayName: 'Jumping Jacks',
    clipName: 'jumping-jack',
    defaultCamera: 'front',
    primaryMuscles: ['calves', 'quadriceps', 'shoulders'],
    secondaryMuscles: ['glutes', 'abs'],
    breathingCue: 'Maintain steady rhythmic breathing throughout.',
  },
  'walking-lunge': {
    exerciseSlug: 'walking-lunge',
    displayName: 'Dumbbell Walking Lunge',
    clipName: 'walking-lunge',
    defaultCamera: 'side',
    primaryMuscles: ['quadriceps', 'glutes'],
    secondaryMuscles: ['hamstrings', 'calves', 'abs'],
    breathingCue: 'Inhale as you step and lower; exhale as you drive upward.',
  },
}

export function getAnimationSpec(slug: string | null | undefined): ExerciseAnimationSpec | null {
  if (!slug) return null
  return EXERCISE_ANIMATION_REGISTRY[slug] ?? null
}

/**
 * Shared asset location for the properly licensed Draco-compressed GLB model.
 * See frontend/public/models/LICENSES.md for redistribution licensing rules.
 */
export const ATHLETE_GLB_URL = '/models/fitus-athlete.glb'
