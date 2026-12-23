import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, Loader2, Target } from 'lucide-react'
import { FitUsLogo } from '@/components/common/FitUsLogo'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/features/auth/AuthContext'
import { ApiError } from '@/services/apiClient'
import { fitusApi, type GoalDto } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn } from '@/lib/utils'
import type { UnitSystem } from '@/types'

const GOAL_OPTIONS: Array<{ type: GoalDto['goalType']; label: string }> = [
  { type: 'MUSCLE_BUILDING', label: 'Build Lean Muscle' },
  { type: 'WEIGHT_LOSS', label: 'Weight Loss' },
  { type: 'WEIGHT_GAIN', label: 'Weight Gain' },
  { type: 'STRENGTH_IMPROVEMENT', label: 'Increase Strength' },
  { type: 'GENERAL_FITNESS', label: 'General Fitness' },
  { type: 'MAINTENANCE', label: 'Maintenance' },
]

const EXPERIENCE_OPTIONS = [
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
] as const

const ENVIRONMENTS = ['Commercial Gym', 'Home Gym', 'Bodyweight / Outdoor'] as const

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Singapore',
]

export function OnboardingPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, refreshUser } = useAuth()
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [step, setStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: user?.displayName ?? '',
    dateOfBirth: '',
    gender: 'Prefer not to say',
    heightCm: '175',
    currentWeightKg: '72',
    targetWeightKg: '70',
    experienceLevel: 'INTERMEDIATE' as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED',
    goalType: 'GENERAL_FITNESS' as GoalDto['goalType'],
    workoutEnvironment: 'Commercial Gym',
    weeklyWorkoutTarget: 4,
    unitSystem: 'METRIC' as UnitSystem,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  })

  const validateStep = () => {
    setError(null)
    if (step === 1) {
      if (form.name.trim().length < 2) return setError('Please enter your display name.'), false
      const h = Number(form.heightCm)
      const w = Number(form.currentWeightKg)
      if (!h || h < 100 || h > 250) return setError('Enter a realistic height in cm (100–250).'), false
      if (!w || w < 25 || w > 300) return setError('Enter a realistic weight in kg (25–300).'), false
    }
    return true
  }

  const next = async () => {
    if (!validateStep()) return
    if (step < 3) {
      setStep(step + 1)
      return
    }
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const currentKg = Number(form.currentWeightKg)
      const targetKg = Number(form.targetWeightKg) || currentKg
      const selectedGoalLabel =
        GOAL_OPTIONS.find((g) => g.type === form.goalType)?.label ?? 'Fitness Goal'

      await fitusApi.profiles.updateMe({
        displayName: form.name.trim(),
        dateOfBirth: form.dateOfBirth || undefined,
        gender: form.gender,
        heightCm: Number(form.heightCm),
        currentWeightKg: currentKg,
        experienceLevel: form.experienceLevel,
        workoutEnvironment: form.workoutEnvironment,
        weeklyWorkoutTarget: form.weeklyWorkoutTarget,
        preferredUnitSystem: form.unitSystem,
        timezone: form.timezone,
        markOnboardingComplete: true,
      })

      await fitusApi.goals.create({
        goalType: form.goalType,
        title: selectedGoalLabel,
        startWeightKg: currentKg,
        targetWeightKg: targetKg,
        weeklyWorkoutTarget: form.weeklyWorkoutTarget,
      })

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile.me }),
        queryClient.invalidateQueries({ queryKey: queryKeys.goals.all }),
        refreshUser(),
      ])

      pushToast({
        title: 'Onboarding Complete',
        description: 'Your profile and active goal are saved.',
        variant: 'lime',
      })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const msg = err instanceof ApiError ? err.detail || err.title : 'Could not save onboarding data.'
      setError(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas hero-aurora text-primary flex flex-col">
      <header className="flex h-16 items-center justify-between border-b border-border-subtle px-4 sm:px-8">
        <Link to="/">
          <FitUsLogo />
        </Link>
        <Badge variant="default">Step {step} of 3</Badge>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-6 flex items-center gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex-1">
              <div className={cn('h-1.5 rounded-full transition-colors', step >= i ? 'bg-lime' : 'bg-elevated')} />
              <span className="mt-1.5 block text-[11px] font-medium text-secondary">
                {i === 1 ? 'Personal & Body' : i === 2 ? 'Goals & Training' : 'Units & Review'}
              </span>
            </div>
          ))}
        </div>

        <Card className="p-6 sm:p-8 border-border-strong overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {step === 1 && (
                <>
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight">Tell us about you</h1>
                    <p className="mt-1 text-xs text-secondary">
                      Saved directly to your FitUs profile using canonical metric units.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Label htmlFor="ob-name">Display Name</Label>
                      <Input
                        id="ob-name"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-dob">Date of Birth (optional)</Label>
                      <Input
                        id="ob-dob"
                        type="date"
                        value={form.dateOfBirth}
                        onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-gender">Gender (optional)</Label>
                      <select
                        id="ob-gender"
                        value={form.gender}
                        onChange={(e) => setForm({ ...form, gender: e.target.value })}
                        className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                        <option value="Prefer not to say">Prefer not to say</option>
                      </select>
                    </div>
                    <div>
                      <Label htmlFor="ob-height">Height (cm)</Label>
                      <Input
                        id="ob-height"
                        type="number"
                        value={form.heightCm}
                        onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-weight">Current Weight (kg)</Label>
                      <Input
                        id="ob-weight"
                        type="number"
                        step="0.1"
                        value={form.currentWeightKg}
                        onChange={(e) => setForm({ ...form, currentWeightKg: e.target.value })}
                      />
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight">Goals &amp; workout style</h1>
                    <p className="mt-1 text-xs text-secondary">
                      Creates your active fitness goal and sets your weekly target.
                    </p>
                  </div>

                  <div>
                    <Label>Primary Fitness Goal</Label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {GOAL_OPTIONS.map((g) => (
                        <button
                          key={g.type}
                          type="button"
                          onClick={() => setForm({ ...form, goalType: g.type })}
                          className={cn(
                            'flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition-all',
                            form.goalType === g.type
                              ? 'border-lime bg-lime-soft text-lime'
                              : 'border-border-subtle bg-recessed text-secondary hover:border-border-strong hover:text-primary',
                          )}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Target className="h-3.5 w-3.5" />
                            {g.label}
                          </span>
                          {form.goalType === g.type && <Check className="h-4 w-4" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label>Experience Level</Label>
                      <div className="flex gap-2">
                        {EXPERIENCE_OPTIONS.map((lvl) => (
                          <button
                            key={lvl.value}
                            type="button"
                            onClick={() => setForm({ ...form, experienceLevel: lvl.value })}
                            className={cn(
                              'flex-1 rounded-xl border py-2.5 text-xs font-semibold transition-all',
                              form.experienceLevel === lvl.value
                                ? 'border-purple bg-purple-soft text-purple-bright'
                                : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                            )}
                          >
                            {lvl.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="ob-target-w">Target Weight (kg)</Label>
                      <Input
                        id="ob-target-w"
                        type="number"
                        step="0.1"
                        value={form.targetWeightKg}
                        onChange={(e) => setForm({ ...form, targetWeightKg: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Preferred Environment</Label>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {ENVIRONMENTS.map((env) => (
                        <button
                          key={env}
                          type="button"
                          onClick={() => setForm({ ...form, workoutEnvironment: env })}
                          className={cn(
                            'rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all',
                            form.workoutEnvironment === env
                              ? 'border-lime bg-lime-soft text-lime'
                              : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                          )}
                        >
                          {env}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label>Weekly Workout Target ({form.weeklyWorkoutTarget} days / week)</Label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setForm({ ...form, weeklyWorkoutTarget: d })}
                          className={cn(
                            'h-10 flex-1 rounded-xl border text-xs font-bold tabular-nums transition-all',
                            form.weeklyWorkoutTarget === d
                              ? 'border-lime bg-lime text-lime-ink'
                              : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                          )}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight">Preferences &amp; review</h1>
                    <p className="mt-1 text-xs text-secondary">
                      Canonical metric units are stored in PostgreSQL; timezone ensures accurate daily dates.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label>Preferred Display Units</Label>
                      <div className="flex gap-2">
                        {(['METRIC', 'IMPERIAL'] as const).map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => setForm({ ...form, unitSystem: u })}
                            className={cn(
                              'flex-1 rounded-xl border py-2.5 text-xs font-semibold',
                              form.unitSystem === u
                                ? 'border-lime bg-lime-soft text-lime'
                                : 'border-border-subtle bg-recessed text-secondary',
                            )}
                          >
                            {u === 'METRIC' ? 'Metric (kg / cm)' : 'Imperial (lb / ft)'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="ob-tz">Timezone</Label>
                      <select
                        id="ob-tz"
                        value={form.timezone}
                        onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                        className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                      >
                        {!TIMEZONES.includes(form.timezone) && (
                          <option value={form.timezone}>{form.timezone}</option>
                        )}
                        {TIMEZONES.map((tz) => (
                          <option key={tz} value={tz}>{tz}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-subtle bg-recessed p-4 text-xs space-y-2">
                    <p className="font-semibold text-primary">Summary</p>
                    <div className="grid grid-cols-2 gap-2 text-secondary">
                      <span>Name: <strong className="text-primary">{form.name}</strong></span>
                      <span>Goal: <strong className="text-lime">{form.goalType}</strong></span>
                      <span>Level: <strong className="text-primary">{form.experienceLevel}</strong></span>
                      <span>Target: <strong className="text-primary">{form.weeklyWorkoutTarget} days/wk</strong></span>
                      <span>Environment: <strong className="text-primary">{form.workoutEnvironment}</strong></span>
                      <span>Timezone: <strong className="text-primary">{form.timezone}</strong></span>
                    </div>
                  </div>
                </>
              )}

              {error && <p className="text-xs font-medium text-danger" role="alert">{error}</p>}

              <div className="flex items-center justify-between border-t border-border-subtle pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={step === 1 || saving}
                  onClick={() => setStep(Math.max(1, step - 1))}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>
                <Button type="button" variant="lime" disabled={saving} onClick={() => void next()}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {step === 3 ? 'Save & Enter Dashboard' : 'Next Step'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </motion.div>
          </AnimatePresence>
        </Card>
      </main>
    </div>
  )
}
