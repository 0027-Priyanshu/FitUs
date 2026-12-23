import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Target } from 'lucide-react'
import { FitUsLogo } from '@/components/common/FitUsLogo'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn } from '@/lib/utils'
import type { DifficultyLevel, UnitSystem } from '@/types'

const GOALS = [
  'Build Lean Muscle',
  'Fat Loss & Conditioning',
  'Increase Strength',
  'General Fitness & Health',
  'Athletic Endurance',
]

const ENVIRONMENTS: Array<'Commercial Gym' | 'Home Gym' | 'Bodyweight / Outdoor'> = [
  'Commercial Gym',
  'Home Gym',
  'Bodyweight / Outdoor',
]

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
  const profile = useFitUsStore((s) => s.profile)
  const updateProfile = useFitUsStore((s) => s.updateProfile)
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [step, setStep] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: profile.name,
    age: String(profile.age),
    gender: profile.gender,
    heightCm: String(profile.heightCm),
    currentWeightKg: String(profile.currentWeightKg),
    targetWeightKg: String(profile.targetWeightKg),
    experienceLevel: profile.experienceLevel as DifficultyLevel,
    primaryGoal: profile.primaryGoal,
    workoutEnvironment: profile.workoutEnvironment,
    weeklyWorkoutTarget: profile.weeklyWorkoutTarget,
    unitSystem: profile.unitSystem as UnitSystem,
    timezone: profile.timezone,
  })

  const validateStep = () => {
    setError(null)
    if (step === 1) {
      if (form.name.trim().length < 2) return setError('Please enter your name.'), false
      const age = Number(form.age)
      const h = Number(form.heightCm)
      const w = Number(form.currentWeightKg)
      if (!age || age < 13 || age > 100) return setError('Enter a valid age (13–100).'), false
      if (!h || h < 100 || h > 250) return setError('Enter a realistic height in cm (100–250).'), false
      if (!w || w < 25 || w > 300) return setError('Enter a realistic weight in kg (25–300).'), false
    }
    return true
  }

  const next = () => {
    if (!validateStep()) return
    if (step < 3) setStep(step + 1)
    else {
      updateProfile({
        name: form.name.trim(),
        age: Number(form.age),
        gender: form.gender,
        heightCm: Number(form.heightCm),
        currentWeightKg: Number(form.currentWeightKg),
        targetWeightKg: Number(form.targetWeightKg) || Number(form.currentWeightKg),
        experienceLevel: form.experienceLevel,
        primaryGoal: form.primaryGoal,
        workoutEnvironment: form.workoutEnvironment,
        weeklyWorkoutTarget: form.weeklyWorkoutTarget,
        unitSystem: form.unitSystem,
        timezone: form.timezone,
      })
      pushToast({
        title: 'Onboarding Preferences Applied (Local Demo)',
        description: 'Stored in browser session state only — Phase 3 persists to PostgreSQL.',
        variant: 'lime',
      })
      navigate('/dashboard')
    }
  }

  return (
    <div className="min-h-screen bg-canvas hero-aurora text-primary flex flex-col">
      <header className="flex h-16 items-center justify-between border-b border-border-subtle px-4 sm:px-8">
        <Link to="/">
          <FitUsLogo />
        </Link>
        <Badge variant="default">Step {step} of 3 • UI Demo</Badge>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10">
        {/* Progress bar */}
        <div className="mb-6 flex items-center gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex-1">
              <div
                className={cn(
                  'h-1.5 rounded-full transition-colors',
                  step >= i ? 'bg-lime' : 'bg-elevated',
                )}
              />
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
                      Used to personalize plans and target estimates. Avoids unnecessary sensitive fields.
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
                      <Label htmlFor="ob-age">Age</Label>
                      <Input
                        id="ob-age"
                        type="number"
                        value={form.age}
                        onChange={(e) => setForm({ ...form, age: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-gender">Gender (optional)</Label>
                      <select
                        id="ob-gender"
                        value={form.gender}
                        onChange={(e) =>
                          setForm({ ...form, gender: e.target.value as typeof form.gender })
                        }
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
                      Your weekly workout target powers your separate Weekly Consistency Streak.
                    </p>
                  </div>

                  <div>
                    <Label>Primary Fitness Goal</Label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {GOALS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setForm({ ...form, primaryGoal: g })}
                          className={cn(
                            'flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs font-semibold transition-all',
                            form.primaryGoal === g
                              ? 'border-lime bg-lime-soft text-lime'
                              : 'border-border-subtle bg-recessed text-secondary hover:border-border-strong hover:text-primary',
                          )}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Target className="h-3.5 w-3.5" />
                            {g}
                          </span>
                          {form.primaryGoal === g && <Check className="h-4 w-4" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label>Experience Level</Label>
                      <div className="flex gap-2">
                        {(['Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setForm({ ...form, experienceLevel: lvl })}
                            className={cn(
                              'flex-1 rounded-xl border py-2.5 text-xs font-semibold transition-all',
                              form.experienceLevel === lvl
                                ? 'border-purple bg-purple-soft text-purple-bright'
                                : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                            )}
                          >
                            {lvl}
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
                      {[2, 3, 4, 5, 6, 7].map((d) => (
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
                      Canonical metric units are stored in the backend; timezone keeps streaks accurate.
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
                        {TIMEZONES.map((tz) => (
                          <option key={tz} value={tz}>{tz}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border-subtle bg-recessed p-4 text-xs space-y-2">
                    <p className="font-semibold text-primary">Summary Preview</p>
                    <div className="grid grid-cols-2 gap-2 text-secondary">
                      <span>Name: <strong className="text-primary">{form.name}</strong></span>
                      <span>Goal: <strong className="text-lime">{form.primaryGoal}</strong></span>
                      <span>Level: <strong className="text-primary">{form.experienceLevel}</strong></span>
                      <span>Target: <strong className="text-primary">{form.weeklyWorkoutTarget} days/wk</strong></span>
                      <span>Environment: <strong className="text-primary">{form.workoutEnvironment}</strong></span>
                      <span>Timezone: <strong className="text-primary">{form.timezone}</strong></span>
                    </div>
                  </div>
                </>
              )}

              {error && <p className="text-xs font-medium text-danger">{error}</p>}

              <div className="flex items-center justify-between border-t border-border-subtle pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={step === 1}
                  onClick={() => setStep(Math.max(1, step - 1))}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>
                <Button type="button" variant="lime" onClick={next}>
                  {step === 3 ? 'Enter Dashboard' : 'Next Step'}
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
