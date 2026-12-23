import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Moon, Save, ShieldCheck, Sun } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Label } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { AchievementBadge } from '@/components/gamification/AchievementBadge'
import { StreakPills } from '@/components/common/StreakPills'
import { MOCK_ACHIEVEMENTS } from '@/data/achievements'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, formatHeight, formatWeight, getInitials } from '@/lib/utils'
import type { UnitSystem } from '@/types'

const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Singapore',
]

export function ProfileSettingsPage({ initialTab = 'profile' }: { initialTab?: 'profile' | 'settings' }) {
  const profile = useFitUsStore((s) => s.profile)
  const updateProfile = useFitUsStore((s) => s.updateProfile)
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [tab, setTab] = useState<'profile' | 'settings'>(initialTab)
  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const [name, setName] = useState(profile.name)
  const [goal, setGoal] = useState(profile.primaryGoal)
  const [heightCm, setHeightCm] = useState(String(profile.heightCm))
  const [weightKg, setWeightKg] = useState(String(Number(profile.currentWeightKg.toFixed(1))))
  const [targetKg, setTargetKg] = useState(String(Number(profile.targetWeightKg.toFixed(1))))

  const featuredBadges = MOCK_ACHIEVEMENTS.filter((a) => a.featured)

  const saveProfile = () => {
    updateProfile({
      name: name.trim() || profile.name,
      primaryGoal: goal.trim() || profile.primaryGoal,
      heightCm: Number(heightCm) || profile.heightCm,
      currentWeightKg: Number(weightKg) || profile.currentWeightKg,
      targetWeightKg: Number(targetKg) || profile.targetWeightKg,
    })
    pushToast({
      title: 'Profile Updated (Local Demo)',
      description: 'Changes apply to current browser session only.',
      variant: 'lime',
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tab === 'profile' ? 'Profile' : 'Settings'}
        subtitle="Manage your personal metrics, display units, timezone, notifications, and featured achievement shelf."
        showSampleTag
      />

      {/* Profile Summary Hero */}
      <Card className="hero-aurora border-border-strong p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-lime to-purple text-2xl font-extrabold text-canvas shadow-glow-purple">
              {getInitials(profile.name)}
            </div>
            <div>
              <h2 className="text-xl font-bold text-primary">{profile.name}</h2>
              <p className="text-xs text-secondary">{profile.email} • Joined {profile.joinDate}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant="lime">Level {profile.level}</Badge>
                <Badge variant="purple">{profile.experienceLevel}</Badge>
                <Badge variant="default">{profile.primaryGoal}</Badge>
              </div>
            </div>
          </div>

          <StreakPills
            dailyStreak={profile.dailyStreakCurrent}
            weeklyStreak={profile.weeklyStreakCurrent}
          />
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-border-subtle">
        {(['profile', 'settings'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'relative pb-3 text-sm font-semibold capitalize transition-colors',
              tab === t ? 'text-lime' : 'text-secondary hover:text-primary',
            )}
          >
            {t === 'profile' ? 'Profile & Measurements' : 'Preferences & Account'}
            {tab === t && <span className="absolute bottom-0 inset-x-0 h-0.5 rounded-full bg-lime" />}
          </button>
        ))}
      </div>

      {tab === 'profile' ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Personal Info &amp; Body Measurements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="prof-name">Display Name</Label>
                  <Input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="prof-goal">Fitness Goal</Label>
                  <Input id="prof-goal" value={goal} onChange={(e) => setGoal(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="prof-height">
                    Height (stored in cm • display: {formatHeight(profile.heightCm, profile.unitSystem)})
                  </Label>
                  <Input id="prof-height" type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="prof-weight">
                    Current Weight (kg • display: {formatWeight(profile.currentWeightKg, profile.unitSystem)})
                  </Label>
                  <Input id="prof-weight" type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="prof-target">
                    Target Weight (kg • display: {formatWeight(profile.targetWeightKg, profile.unitSystem)})
                  </Label>
                  <Input id="prof-target" type="number" step="0.1" value={targetKg} onChange={(e) => setTargetKg(e.target.value)} />
                </div>
                <div>
                  <Label>Weekly Workout Target</Label>
                  <div className="flex h-11 items-center rounded-xl border border-border-subtle bg-recessed px-3.5 text-sm font-semibold tabular-nums">
                    {profile.weeklyWorkoutTarget} workouts / week
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button variant="lime" onClick={saveProfile}>
                  <Save className="h-4 w-4" />
                  Save Changes (Demo)
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Featured Achievement Shelf */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Featured Achievements</CardTitle>
              <Link to="/achievements" className="text-xs font-medium text-lime hover:underline">
                View all
              </Link>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3">
              {featuredBadges.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col items-center rounded-tile border border-border-subtle bg-recessed p-3 text-center"
                >
                  <AchievementBadge achievement={b} size="sm" />
                  <span className="mt-2 text-[10px] font-bold text-primary line-clamp-1">
                    {b.title}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Display, Units &amp; Timezone</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <Label>Preferred Unit System</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(['METRIC', 'IMPERIAL'] as UnitSystem[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => updateProfile({ unitSystem: u })}
                      className={cn(
                        'rounded-xl border py-2.5 text-xs font-semibold transition-colors',
                        profile.unitSystem === u
                          ? 'border-lime bg-lime-soft text-lime'
                          : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                      )}
                    >
                      {u === 'METRIC' ? 'Metric (kg / cm)' : 'Imperial (lb / ft)'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label htmlFor="set-tz">Timezone (streak &amp; daily summary accuracy)</Label>
                <select
                  id="set-tz"
                  value={profile.timezone}
                  onChange={(e) => updateProfile({ timezone: e.target.value })}
                  className="flex h-11 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-sm text-primary focus:border-lime focus:outline-none"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-recessed p-3.5">
                <div className="flex items-center gap-2.5">
                  {profile.theme === 'dark' ? (
                    <Moon className="h-4 w-4 text-purple-bright" />
                  ) : (
                    <Sun className="h-4 w-4 text-amber-accent" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-primary">Theme Preference</p>
                    <p className="text-[10px] text-muted">
                      Dark is primary; light mode token stub included
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="surface"
                  onClick={() => updateProfile({ theme: profile.theme === 'dark' ? 'light' : 'dark' })}
                >
                  {profile.theme === 'dark' ? 'Dark' : 'Light (Preview)'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notifications &amp; Account</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { key: 'workoutReminders' as const, label: 'Workout Reminders', desc: 'Scheduled split notifications' },
                { key: 'streakAlerts' as const, label: 'Streak Alerts', desc: 'Daily & weekly consistency nudges' },
                { key: 'achievementUnlocks' as const, label: 'Achievement Unlocks', desc: 'New badge & level-up alerts' },
                { key: 'weeklySummary' as const, label: 'Weekly Summary Email', desc: 'Progress digest (Phase 3+)' },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-recessed px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-semibold text-primary">{item.label}</p>
                    <p className="text-[10px] text-muted">{item.desc}</p>
                  </div>
                  <Switch
                    checked={profile.notifications[item.key]}
                    onCheckedChange={(checked) =>
                      updateProfile({
                        notifications: { ...profile.notifications, [item.key]: checked },
                      })
                    }
                    aria-label={item.label}
                  />
                </div>
              ))}

              <div className="flex items-start gap-2 rounded-xl border border-border-subtle bg-recessed p-3 text-[11px] text-secondary mt-2">
                <ShieldCheck className="h-4 w-4 text-lime shrink-0 mt-0.5" />
                <span>
                  Account password changes, active session revocation, data export, and deletion workflows are deferred until Phase 3 backend integration.
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
