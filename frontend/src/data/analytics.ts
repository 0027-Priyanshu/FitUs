import type { NotificationItem, UserProfile } from '@/types'

export const INITIAL_USER_PROFILE: UserProfile = {
  name: 'Aarav Sharma',
  email: 'aarav.sharma@example.com',
  handle: '@aarav.fits',
  age: 25,
  gender: 'Male',
  heightCm: 178,
  currentWeightKg: 74.6,
  targetWeightKg: 72.0,
  experienceLevel: 'Intermediate',
  primaryGoal: 'Build Lean Muscle',
  workoutEnvironment: 'Commercial Gym',
  weeklyWorkoutTarget: 5,
  unitSystem: 'METRIC',
  timezone: 'Asia/Kolkata',
  theme: 'dark',
  level: 12,
  totalXp: 4680,
  nextLevelXp: 5400,
  dailyStreakCurrent: 9,
  dailyStreakLongest: 18,
  weeklyStreakCurrent: 5,
  weeklyStreakLongest: 9,
  dailyCalorieTarget: 2250,
  proteinTargetG: 140,
  carbsTargetG: 245,
  fatTargetG: 70,
  waterTargetMl: 3000,
  joinDate: 'November 2026',
  notifications: {
    workoutReminders: true,
    streakAlerts: true,
    achievementUnlocks: true,
    weeklySummary: false,
  },
}

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n-1',
    title: 'New Personal Record',
    body: 'Barbell Bench Press estimated 1RM reached 100 kg (sample preview).',
    timeLabel: '2h ago',
    type: 'PR',
    read: false,
  },
  {
    id: 'n-2',
    title: 'Badge Highlight: Consistency Starter',
    body: 'You hit your weekly workout target 4 weeks running (UI preview).',
    timeLabel: '1d ago',
    type: 'ACHIEVEMENT',
    read: false,
  },
  {
    id: 'n-3',
    title: 'Weekly Streak Active',
    body: 'Complete 1 more planned session this week to reach a 6-week streak.',
    timeLabel: '2d ago',
    type: 'STREAK',
    read: true,
  },
]

export const WEEKLY_ACTIVITY_SERIES = [
  { day: 'Mon', volumeK: 7.4, activeCal: 368, activeMin: 47, steps: 9420 },
  { day: 'Tue', volumeK: 10.8, activeCal: 446, activeMin: 52, steps: 11250 },
  { day: 'Wed', volumeK: 3.2, activeCal: 315, activeMin: 34, steps: 10180 },
  { day: 'Thu', volumeK: 7.2, activeCal: 355, activeMin: 45, steps: 8840 },
  { day: 'Fri', volumeK: 0, activeCal: 185, activeMin: 22, steps: 7120 },
  { day: 'Sat', volumeK: 4.9, activeCal: 288, activeMin: 41, steps: 9650 },
  { day: 'Sun', volumeK: 0, activeCal: 120, activeMin: 18, steps: 6430 },
]

export const WEIGHT_TREND_WEEK = [
  { label: 'Dec 17', weightKg: 75.4 },
  { label: 'Dec 18', weightKg: 75.2 },
  { label: 'Dec 19', weightKg: 75.1 },
  { label: 'Dec 20', weightKg: 74.9 },
  { label: 'Dec 21', weightKg: 74.8 },
  { label: 'Dec 22', weightKg: 74.7 },
  { label: 'Dec 23', weightKg: 74.6 },
]

export const WEIGHT_TREND_MONTH = [
  { label: 'Nov 25', weightKg: 76.8 },
  { label: 'Dec 01', weightKg: 76.3 },
  { label: 'Dec 06', weightKg: 75.9 },
  { label: 'Dec 11', weightKg: 75.5 },
  { label: 'Dec 16', weightKg: 75.2 },
  { label: 'Dec 20', weightKg: 74.9 },
  { label: 'Dec 23', weightKg: 74.6 },
]

export const WEIGHT_TREND_QUARTER = [
  { label: 'Oct W1', weightKg: 78.6 },
  { label: 'Oct W3', weightKg: 78.1 },
  { label: 'Nov W1', weightKg: 77.4 },
  { label: 'Nov W3', weightKg: 76.5 },
  { label: 'Dec W1', weightKg: 75.8 },
  { label: 'Dec W2', weightKg: 75.1 },
  { label: 'Dec W4', weightKg: 74.6 },
]

export const STRENGTH_PROGRESSION_BY_EXERCISE: Record<
  string,
  { name: string; unit: 'kg'; deltaKg: number; series: Array<{ label: string; e1rmKg: number }> }
> = {
  'ex-bench-press': {
    name: 'Bench Press (e1RM)',
    unit: 'kg',
    deltaKg: 6.5,
    series: [
      { label: 'Nov 12', e1rmKg: 93.5 },
      { label: 'Nov 19', e1rmKg: 95.0 },
      { label: 'Nov 26', e1rmKg: 96.5 },
      { label: 'Dec 04', e1rmKg: 97.5 },
      { label: 'Dec 11', e1rmKg: 98.5 },
      { label: 'Dec 18', e1rmKg: 99.0 },
      { label: 'Dec 22', e1rmKg: 100.0 },
    ],
  },
  'ex-back-squat': {
    name: 'Back Squat (e1RM)',
    unit: 'kg',
    deltaKg: 9.0,
    series: [
      { label: 'Nov 12', e1rmKg: 121.0 },
      { label: 'Nov 19', e1rmKg: 123.5 },
      { label: 'Nov 26', e1rmKg: 125.0 },
      { label: 'Dec 04', e1rmKg: 126.5 },
      { label: 'Dec 11', e1rmKg: 128.0 },
      { label: 'Dec 18', e1rmKg: 129.0 },
      { label: 'Dec 20', e1rmKg: 130.0 },
    ],
  },
  'ex-rdl': {
    name: 'Romanian Deadlift (e1RM)',
    unit: 'kg',
    deltaKg: 7.5,
    series: [
      { label: 'Nov 12', e1rmKg: 107.5 },
      { label: 'Nov 19', e1rmKg: 109.0 },
      { label: 'Nov 26', e1rmKg: 110.5 },
      { label: 'Dec 04', e1rmKg: 112.0 },
      { label: 'Dec 11', e1rmKg: 113.5 },
      { label: 'Dec 18', e1rmKg: 114.0 },
      { label: 'Dec 20', e1rmKg: 115.0 },
    ],
  },
}

export const MUSCLE_DISTRIBUTION_DATA = [
  { name: 'Chest', value: 26, color: '#C5F82A' },
  { name: 'Back', value: 24, color: '#84B81C' },
  { name: 'Legs', value: 22, color: '#7C5CFF' },
  { name: 'Shoulders', value: 15, color: '#FBBF24' },
  { name: 'Arms & Core', value: 13, color: '#4B5563' },
]

export const PERSONAL_RECORDS_MOCK = [
  { id: 'pr-1', label: 'Bench Press', valueKg: 100, dateLabel: 'Dec 22, 2026', accent: 'lime' as const },
  { id: 'pr-2', label: 'Back Squat', valueKg: 130, dateLabel: 'Dec 20, 2026', accent: 'purple' as const },
  { id: 'pr-3', label: 'Romanian Deadlift', valueKg: 115, dateLabel: 'Dec 11, 2026', accent: 'emerald' as const },
]

export const DASHBOARD_HEART_RATE_SAMPLE = [
  { time: '00:00', bpm: 64 },
  { time: '03:00', bpm: 58 },
  { time: '06:00', bpm: 71 },
  { time: '09:00', bpm: 84 },
  { time: '12:00', bpm: 76 },
  { time: '15:00', bpm: 96 },
  { time: '18:00', bpm: 124 },
  { time: '21:00', bpm: 78 },
  { time: '24:00', bpm: 69 },
]

export const LANDING_TESTIMONIALS_SAMPLE = [
  {
    name: 'Rohan M. (Sample)',
    role: 'Consistent Lifter',
    quote: 'Tracking my push/pull splits alongside daily dal-paneer macros without juggling three apps changed how consistent I feel.',
    metric: '18-week streak (illustrative)',
  },
  {
    name: 'Meera K. (Sample)',
    role: 'Strength Beginner',
    quote: 'Seeing my weekly consistency streak survive planned rest days kept me showing up without burnout.',
    metric: '42 workouts logged (illustrative)',
  },
  {
    name: 'Siddharth P. (Sample)',
    role: 'Data-Driven Athlete',
    quote: 'The strength curves and resting timers during gym sessions are clean, fast, and never cluttered.',
    metric: '+15% e1RM gain (illustrative)',
  },
]
