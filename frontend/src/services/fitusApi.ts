import { apiClient, refreshAccessToken } from './apiClient'
import { tokenStore } from './tokenStore'

// ---- Phase 3 DTOs ----

export interface MessageResponseDto {
  message: string
}

export interface AuthUserSummaryDto {
  id: string
  email: string
  role: string
  emailVerified: boolean
  displayName: string | null
  onboardingCompleted: boolean
}

export interface TokenResponseDto {
  accessToken: string
  expiresAt: string
  expiresInSeconds: number
  tokenType: string
  user: AuthUserSummaryDto
}

export interface CurrentUserDto {
  id: string
  email: string
  role: string
  status: string
  emailVerified: boolean
  displayName: string | null
  onboardingCompleted: boolean
  totalXp: number
  currentLevel: number
  dailyStreakCurrent: number
  dailyStreakLongest: number
  weeklyStreakCurrent: number
  weeklyStreakLongest: number
  createdAt: string
}

export interface ProfileDto {
  userId: string
  displayName: string
  avatarUrl: string | null
  dateOfBirth: string | null
  gender: string | null
  heightCm: number | null
  currentWeightKg: number | null
  activityLevel: string | null
  experienceLevel: string | null
  workoutEnvironment: string | null
  preferredUnitSystem: 'METRIC' | 'IMPERIAL'
  timezone: string
  themePreference: 'DARK' | 'LIGHT' | 'SYSTEM'
  weeklyWorkoutTarget: number
  notificationPreferences: string
  onboardingCompletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface UpdateProfilePayload {
  displayName?: string
  avatarUrl?: string
  dateOfBirth?: string
  gender?: string
  heightCm?: number
  currentWeightKg?: number
  activityLevel?: 'SEDENTARY' | 'LIGHT' | 'MODERATE' | 'ACTIVE' | 'VERY_ACTIVE'
  experienceLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
  workoutEnvironment?: string
  preferredUnitSystem?: 'METRIC' | 'IMPERIAL'
  timezone?: string
  themePreference?: 'DARK' | 'LIGHT' | 'SYSTEM'
  weeklyWorkoutTarget?: number
  markOnboardingComplete?: boolean
}

export interface WeightHistoryDto {
  id: string
  weightKg: number
  bodyFatPct: number | null
  recordedDate: string
  recordedAt: string
  source: 'MANUAL' | 'DEVICE'
  notes: string | null
}

export interface CreateWeightEntryPayload {
  weight: number
  unit?: 'KG' | 'LB'
  bodyFatPct?: number
  recordedDate: string
  source?: 'MANUAL' | 'DEVICE'
  notes?: string
}

export interface GoalDto {
  id: string
  goalType: 'WEIGHT_LOSS' | 'WEIGHT_GAIN' | 'MUSCLE_BUILDING' | 'GENERAL_FITNESS' | 'STRENGTH_IMPROVEMENT' | 'MAINTENANCE'
  title: string | null
  startWeightKg: number | null
  targetWeightKg: number | null
  targetWeeklyRateKg: number | null
  weeklyWorkoutTarget: number | null
  targetDate: string | null
  dailyCalorieTarget: number | null
  proteinTargetG: number | null
  carbsTargetG: number | null
  fatTargetG: number | null
  waterTargetMl: number | null
  status: 'ACTIVE' | 'ACHIEVED' | 'PAUSED' | 'ABANDONED'
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateGoalPayload {
  goalType: GoalDto['goalType']
  title?: string
  startWeightKg?: number
  targetWeightKg?: number
  targetWeeklyRateKg?: number
  weeklyWorkoutTarget?: number
  targetDate?: string
  dailyCalorieTarget?: number
  proteinTargetG?: number
  carbsTargetG?: number
  fatTargetG?: number
  waterTargetMl?: number
}

export interface UpdateGoalPayload extends Partial<CreateGoalPayload> {
  status?: GoalDto['status']
  isActive?: boolean
}

// ---- Phase 4.1–4.6 DTOs ----

export interface PageResponseDto<T> {
  items: T[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

export interface MuscleGroupDto {
  id: string
  slug: string
  name: string
  bodyRegion: string
}

export type ExerciseCategoryApi = 'STRENGTH' | 'CARDIO' | 'MOBILITY' | 'PLYOMETRICS' | 'CALISTHENICS'
export type EquipmentApi = 'BARBELL' | 'DUMBBELL' | 'MACHINE' | 'CABLE' | 'BODYWEIGHT' | 'KETTLEBELL' | 'BAND' | 'OTHER'
export type DifficultyApi = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
export type TrackingTypeApi = 'WEIGHT_REPS' | 'BODYWEIGHT_REPS' | 'TIME' | 'DISTANCE_TIME'
export type SetTypeApi = 'WARMUP' | 'WORKING' | 'DROPSET' | 'FAILURE'

export interface ExerciseSummaryDto {
  id: string
  slug: string | null
  name: string
  category: ExerciseCategoryApi
  equipment: EquipmentApi
  difficulty: DifficultyApi
  movementPattern: string | null
  trackingType: TrackingTypeApi
  metValue: number | null
  isSystem: boolean
  primaryMuscles: string[]
  secondaryMuscles: string[]
}

export interface ExerciseDetailDto extends ExerciseSummaryDto {
  description: string | null
  instructions: string | null
  tips: string | null
  mediaUrl: string | null
  source: string
  licenseNote: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateExercisePayload {
  name: string
  description?: string
  instructions?: string
  tips?: string
  category: ExerciseCategoryApi
  equipment: EquipmentApi
  difficulty: DifficultyApi
  movementPattern?: string
  trackingType?: TrackingTypeApi
  metValue?: number
  mediaUrl?: string
  primaryMuscles?: string[]
  secondaryMuscles?: string[]
}

export type UpdateExercisePayload = Partial<CreateExercisePayload>

export interface WorkoutExerciseDto {
  id: string
  exerciseId: string
  exerciseName: string
  primaryMuscle: string
  trackingType: TrackingTypeApi
  sortOrder: number
  targetSets: number
  targetRepsMin: number
  targetRepsMax: number
  targetWeightKg: number | null
  restSeconds: number
  notes: string | null
}

export interface WorkoutDayDto {
  id: string
  name: string
  dayOrder: number
  scheduledWeekday: number | null
  isRestDay: boolean
  notes: string | null
  exercises: WorkoutExerciseDto[]
}

export interface WorkoutPlanSummaryDto {
  id: string
  name: string
  description: string | null
  goalFocus: string | null
  difficulty: DifficultyApi
  daysPerWeek: number
  isTemplate: boolean
  isActive: boolean
  dayCount: number
  exerciseCount: number
  createdAt: string
  updatedAt: string
}

export interface WorkoutPlanDetailDto {
  id: string
  name: string
  description: string | null
  goalFocus: string | null
  difficulty: DifficultyApi
  daysPerWeek: number
  isTemplate: boolean
  isActive: boolean
  days: WorkoutDayDto[]
  createdAt: string
  updatedAt: string
}

export interface PlanExerciseInput {
  exerciseId: string
  targetSets: number
  targetRepsMin: number
  targetRepsMax: number
  targetWeightKg?: number
  restSeconds: number
  notes?: string
}

export interface CreateWorkoutPlanPayload {
  name: string
  description?: string
  goalFocus?: string
  difficulty?: DifficultyApi
  daysPerWeek?: number
  isActive?: boolean
  days?: Array<{
    name: string
    scheduledWeekday?: number
    isRestDay?: boolean
    notes?: string
    exercises?: PlanExerciseInput[]
  }>
}

export interface ScheduleDaySlotDto {
  weekday: number
  dayLabel: string
  date: string
  isToday: boolean
  status: 'WORKOUT' | 'REST' | 'UNSCHEDULED'
  workoutDayId: string | null
  workoutDayName: string | null
  exerciseCount: number
}

export interface WeeklyScheduleDto {
  weekStart: string
  todayDate: string
  activePlanId: string | null
  activePlanName: string | null
  days: ScheduleDaySlotDto[]
  today: ScheduleDaySlotDto | null
}

export interface WorkoutSetDto {
  id: string
  exerciseId: string | null
  exerciseNameSnapshot: string
  setOrder: number
  setType: SetTypeApi
  reps: number | null
  weightKg: number | null
  durationSeconds: number | null
  distanceMeters: number | null
  rpe: number | null
  isCompleted: boolean
  completedAt: string | null
  notes: string | null
}

export interface WorkoutSessionDetailDto {
  id: string
  workoutPlanId: string | null
  workoutDayId: string | null
  title: string
  status: 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'ABANDONED'
  startedAt: string
  pausedAt: string | null
  totalPausedSeconds: number
  completedAt: string | null
  localDate: string
  durationSeconds: number
  totalVolumeKg: number
  estimatedCaloriesKcal: number | null
  notes: string | null
  rating: number | null
  version: number
  sets: WorkoutSetDto[]
}

export interface UpsertWorkoutSetPayload {
  exerciseId: string
  setOrder: number
  setType?: SetTypeApi
  reps?: number
  weightKg?: number
  durationSeconds?: number
  distanceMeters?: number
  rpe?: number
  isCompleted?: boolean
  notes?: string
}

export interface WorkoutHistorySummaryDto {
  id: string
  workoutPlanId: string | null
  title: string
  status: 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'ABANDONED'
  startedAt: string
  completedAt: string | null
  localDate: string
  durationSeconds: number
  totalVolumeKg: number
  completedSetCount: number
  exerciseCount: number
  estimatedCaloriesKcal: number | null
  rating: number | null
  notes: string | null
}

export interface UpdateWorkoutHistoryPayload {
  title?: string
  notes?: string
  rating?: number
}

// ---- Phase 5.1–5.5 Analytics DTOs ----

export type AnalyticsPeriod = '7D' | '30D' | '90D' | '1Y' | 'ALL'

export interface WeightPointDto {
  date: string
  weightKg: number
  bodyFatPct: number | null
}

export interface GoalProgressSummaryDto {
  goalId: string
  goalType: string
  title: string | null
  startWeightKg: number | null
  targetWeightKg: number | null
  currentWeightKg: number | null
  remainingKg: number | null
  completionPct: number | null
  targetDate: string | null
}

export interface BodyProgressDto {
  period: string
  from: string | null
  to: string
  currentWeightKg: number | null
  change7dKg: number | null
  change30dKg: number | null
  periodChangeKg: number | null
  hasBodyFatData: boolean
  sufficientData: boolean
  series: WeightPointDto[]
  goalProgress: GoalProgressSummaryDto | null
}

export interface StrengthExerciseOptionDto {
  exerciseId: string
  exerciseName: string
  trackingType: string
  isBodyweight: boolean
  completedSetCount: number
  lastPerformedDate: string
}

export interface StrengthSessionPointDto {
  sessionId: string
  date: string
  bestWeightKg: number | null
  bestReps: number | null
  estimated1RmKg: number | null
  sessionVolumeKg: number
}

export interface PersonalRecordItemDto {
  exerciseId: string
  exerciseName: string
  recordType: 'MAX_WEIGHT' | 'EST_1RM' | 'MAX_SESSION_VOLUME'
  value: number
  unit: string
  reps: number | null
  achievedDate: string
  sessionId: string
}

export interface ExerciseStrengthDto {
  exerciseId: string
  exerciseName: string
  trackingType: string
  isBodyweight: boolean
  period: string
  from: string | null
  to: string
  bestWeightKg: number | null
  bestReps: number | null
  bestEstimated1RmKg: number | null
  sufficientData: boolean
  series: StrengthSessionPointDto[]
  personalRecords: PersonalRecordItemDto[]
}

export interface AnalyticsOverviewDto {
  period: string
  from: string | null
  to: string
  completedWorkouts: number
  totalDurationSeconds: number
  totalVolumeKg: number
  estimatedCaloriesKcal: number | null
  personalRecordCount: number
  currentDailyStreak: number
  longestDailyStreak: number
}

export interface WorkoutBucketPointDto {
  bucketStart: string
  label: string
  workoutCount: number
  durationSeconds: number
  volumeKg: number
}

export interface WorkoutAnalyticsDto {
  period: string
  from: string | null
  to: string
  completedWorkouts: number
  totalDurationSeconds: number
  totalVolumeKg: number
  averageWorkoutsPerWeek: number
  weeklyWorkoutTarget: number
  currentWeekWorkouts: number
  currentDailyStreak: number
  longestDailyStreak: number
  sufficientData: boolean
  series: WorkoutBucketPointDto[]
}

export interface MuscleContributionItemDto {
  slug: string
  name: string
  bodyRegion: string
  weightedSets: number
  percentage: number
  primarySets: number
  secondarySets: number
  weightedVolumeKg: number
}

export interface MuscleAnalyticsDto {
  period: string
  from: string | null
  to: string
  totalWeightedSets: number
  sufficientData: boolean
  muscles: MuscleContributionItemDto[]
}

export interface PeriodComparisonDto {
  label: string
  currentFrom: string
  currentTo: string
  previousFrom: string
  previousTo: string
  currentWorkouts: number
  previousWorkouts: number
  workoutDelta: number
  currentVolumeKg: number
  previousVolumeKg: number
  volumeDeltaKg: number
  volumeChangePct: number | null
  currentDurationSeconds: number
  previousDurationSeconds: number
  durationDeltaSeconds: number
}

export interface InsightItemDto {
  type: 'CONSISTENCY' | 'VOLUME' | 'MUSCLE_BALANCE' | 'PLATEAU' | 'WEIGHT'
  title: string
  explanation: string
  metric: string
  periodWindow: string
  dataSufficiency: 'SUFFICIENT' | 'INSUFFICIENT'
}

export interface InsightsDto {
  weeklyComparison: PeriodComparisonDto
  monthlyComparison: PeriodComparisonDto
  sufficientData: boolean
  insights: InsightItemDto[]
  generatedAt: string
}

// ---- Phase 6 Gamification DTOs ----

export interface AchievementItemDto {
  id: string
  slug: string
  title: string
  description: string
  category: string
  tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM'
  metricType: string
  targetValue: number
  currentProgress: number
  progressPct: number
  xpReward: number
  accent: 'lime' | 'purple' | 'dual' | 'amber'
  unlocked: boolean
  unlockedAt: string | null
}

export interface GamificationSummaryDto {
  totalXp: number
  currentLevel: number
  xpInCurrentLevel: number
  xpRequiredForNextLevel: number
  levelProgressPct: number
  currentDailyStreak: number
  longestDailyStreak: number
  currentWeeklyStreak: number
  longestWeeklyStreak: number
  unlockedCount: number
  totalAchievements: number
  latestUnlocked: AchievementItemDto[]
}

export interface XpLedgerItemDto {
  id: string
  sourceType: string
  sourceId: string
  xpDelta: number
  description: string
  createdAt: string
}

// ---- Phase 7 Nutrition DTOs ----

export interface FoodServingDto {
  id: string
  label: string
  grams: number
  isDefault: boolean
}

export interface FoodDto {
  id: string
  slug: string | null
  name: string
  category: string
  foodState: 'RAW' | 'PREPARED'
  isVegetarian: boolean
  region: 'INDIAN' | 'GLOBAL'
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  fibrePer100g: number
  sugarPer100g: number
  source: string
  sourceNote: string | null
  isSystem: boolean
  servings: FoodServingDto[]
}

export interface UpsertFoodPayload {
  name: string
  category: string
  foodState?: 'RAW' | 'PREPARED'
  isVegetarian?: boolean
  region?: 'INDIAN' | 'GLOBAL'
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  fibrePer100g?: number
  sugarPer100g?: number
  servingLabel?: string
  servingGrams?: number
}

export interface MealEntryDto {
  id: string
  foodId: string | null
  localDate: string
  mealType: 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'CUSTOM'
  customMealLabel: string | null
  foodNameSnapshot: string
  servingLabelSnapshot: string
  quantity: number
  grams: number
  caloriesKcal: number
  proteinG: number
  carbsG: number
  fatG: number
  fibreG: number
  sugarG: number
  notes: string | null
  createdAt: string
}

export interface NutritionTargetsDto {
  dailyCalorieTarget: number
  proteinTargetG: number
  carbsTargetG: number
  fatTargetG: number
  waterTargetMl: number
}

export interface NutrientProgressDto {
  target: number
  consumed: number
  remaining: number
  completionPct: number
  exceeded: boolean
}

export interface DailyNutritionDto {
  date: string
  totals: {
    caloriesKcal: number
    proteinG: number
    carbsG: number
    fatG: number
    fibreG: number
    sugarG: number
  }
  targets: NutritionTargetsDto
  caloriesProgress: NutrientProgressDto
  proteinProgress: NutrientProgressDto
  carbsProgress: NutrientProgressDto
  fatProgress: NutrientProgressDto
  waterMl: number
  entries: MealEntryDto[]
}

export interface NutritionHistoryDto {
  period: string
  from: string | null
  to: string
  loggedDays: number
  avgCaloriesKcal: number
  avgProteinG: number
  avgCarbsG: number
  avgFatG: number
  targets: NutritionTargetsDto
  days: Array<{
    date: string
    caloriesKcal: number
    proteinG: number
    carbsG: number
    fatG: number
    fibreG: number
    entryCount: number
  }>
}

// ---- Phase 8 AI Assistant DTOs ----

export interface AiStatusDto {
  configured: boolean
  provider: string
  model: string | null
  message: string
}

export interface AiConversationSummaryDto {
  id: string
  title: string
  createdAt: string
  updatedAt: string
}

export interface AiMessageDto {
  id: string
  role: 'USER' | 'ASSISTANT' | 'SYSTEM'
  content: string
  provider: string | null
  model: string | null
  promptTokens: number | null
  completionTokens: number | null
  createdAt: string
}

export interface AiConversationDetailDto {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  messages: AiMessageDto[]
}

export interface AiSendMessageResponseDto {
  userMessage: AiMessageDto
  assistantMessage: AiMessageDto
  usedFitUsContext: boolean
}

export const fitusApi = {
  auth: {
    register: (payload: { displayName: string; email: string; password: string }) =>
      apiClient.post<MessageResponseDto>('/auth/register', payload, { skipAuth: true }),
    verifyEmail: (token: string) =>
      apiClient.post<MessageResponseDto>('/auth/verify-email', { token }, { skipAuth: true }),
    resendVerification: (email: string) =>
      apiClient.post<MessageResponseDto>('/auth/resend-verification', { email }, { skipAuth: true }),
    login: async (payload: { email: string; password: string }) => {
      const res = await apiClient.post<TokenResponseDto>('/auth/login', payload, { skipAuth: true })
      tokenStore.set(res.accessToken)
      return res
    },
    refresh: refreshAccessToken,
    logout: async () => {
      try {
        await apiClient.post<MessageResponseDto>('/auth/logout', undefined, {
          skipAuth: true,
          skipRefresh: true,
        })
      } finally {
        tokenStore.clear()
      }
    },
    forgotPassword: (email: string) =>
      apiClient.post<MessageResponseDto>('/auth/forgot-password', { email }, { skipAuth: true }),
    resetPassword: (token: string, newPassword: string) =>
      apiClient.post<MessageResponseDto>('/auth/reset-password', { token, newPassword }, { skipAuth: true }),
  },
  users: {
    me: (signal?: AbortSignal) => apiClient.get<CurrentUserDto>('/users/me', { signal }),
  },
  profiles: {
    me: (signal?: AbortSignal) => apiClient.get<ProfileDto>('/profiles/me', { signal }),
    updateMe: (payload: UpdateProfilePayload) =>
      apiClient.put<ProfileDto>('/profiles/me', payload),
    weightHistory: (signal?: AbortSignal) =>
      apiClient.get<WeightHistoryDto[]>('/profiles/me/weight-history', { signal }),
    addWeightEntry: (payload: CreateWeightEntryPayload) =>
      apiClient.post<WeightHistoryDto>('/profiles/me/weight-history', payload),
  },
  goals: {
    list: (signal?: AbortSignal) => apiClient.get<GoalDto[]>('/goals', { signal }),
    get: (goalId: string, signal?: AbortSignal) =>
      apiClient.get<GoalDto>(`/goals/${goalId}`, { signal }),
    create: (payload: CreateGoalPayload) => apiClient.post<GoalDto>('/goals', payload),
    update: (goalId: string, payload: UpdateGoalPayload) =>
      apiClient.put<GoalDto>(`/goals/${goalId}`, payload),
  },
  exercises: {
    muscleGroups: (signal?: AbortSignal) =>
      apiClient.get<MuscleGroupDto[]>('/exercises/muscle-groups', { signal }),
    list: (
      params: {
        q?: string
        muscle?: string
        category?: string
        equipment?: string
        difficulty?: string
        page?: number
        size?: number
      },
      signal?: AbortSignal,
    ) => {
      const qs = new URLSearchParams()
      if (params.q?.trim()) qs.set('q', params.q.trim())
      if (params.muscle && params.muscle !== 'all') qs.set('muscle', params.muscle)
      if (params.category && params.category !== 'ALL') qs.set('category', params.category)
      if (params.equipment && params.equipment !== 'ALL') qs.set('equipment', params.equipment)
      if (params.difficulty && params.difficulty !== 'ALL') qs.set('difficulty', params.difficulty)
      qs.set('page', String(params.page ?? 0))
      qs.set('size', String(params.size ?? 12))
      return apiClient.get<PageResponseDto<ExerciseSummaryDto>>(`/exercises?${qs.toString()}`, { signal })
    },
    get: (id: string, signal?: AbortSignal) =>
      apiClient.get<ExerciseDetailDto>(`/exercises/${id}`, { signal }),
    create: (payload: CreateExercisePayload) =>
      apiClient.post<ExerciseDetailDto>('/exercises', payload),
    update: (id: string, payload: UpdateExercisePayload) =>
      apiClient.put<ExerciseDetailDto>(`/exercises/${id}`, payload),
    archive: (id: string) => apiClient.delete<void>(`/exercises/${id}`),
  },
  workoutPlans: {
    list: (includeTemplates = false, signal?: AbortSignal) =>
      apiClient.get<WorkoutPlanSummaryDto[]>(
        `/workout-plans?includeTemplates=${includeTemplates}`,
        { signal },
      ),
    get: (planId: string, signal?: AbortSignal) =>
      apiClient.get<WorkoutPlanDetailDto>(`/workout-plans/${planId}`, { signal }),
    create: (payload: CreateWorkoutPlanPayload) =>
      apiClient.post<WorkoutPlanDetailDto>('/workout-plans', payload),
    update: (planId: string, payload: Partial<Omit<CreateWorkoutPlanPayload, 'days'>>) =>
      apiClient.put<WorkoutPlanDetailDto>(`/workout-plans/${planId}`, payload),
    remove: (planId: string) => apiClient.delete<void>(`/workout-plans/${planId}`),
    clone: (planId: string) =>
      apiClient.post<WorkoutPlanDetailDto>(`/workout-plans/${planId}/clone`),
    reorderDayExercises: (planId: string, dayId: string, exercises: PlanExerciseInput[]) =>
      apiClient.put<WorkoutPlanDetailDto>(
        `/workout-plans/${planId}/days/${dayId}/exercises`,
        { exercises },
      ),
    schedule: (weekStart?: string, signal?: AbortSignal) =>
      apiClient.get<WeeklyScheduleDto>(
        weekStart ? `/workouts/schedule?weekStart=${weekStart}` : '/workouts/schedule',
        { signal },
      ),
    updateDaySchedule: (
      planId: string,
      dayId: string,
      payload: { scheduledWeekday?: number | null; isRestDay?: boolean; notes?: string },
    ) =>
      apiClient.put<WorkoutDayDto>(
        `/workout-plans/${planId}/days/${dayId}/schedule`,
        payload,
      ),
  },
  workoutSessions: {
    history: (
      params: {
        from?: string
        to?: string
        planId?: string
        status?: string
        page?: number
        size?: number
      },
      signal?: AbortSignal,
    ) => {
      const qs = new URLSearchParams()
      if (params.from) qs.set('from', params.from)
      if (params.to) qs.set('to', params.to)
      if (params.planId) qs.set('planId', params.planId)
      if (params.status) qs.set('status', params.status)
      qs.set('page', String(params.page ?? 0))
      qs.set('size', String(params.size ?? 10))
      return apiClient.get<PageResponseDto<WorkoutHistorySummaryDto>>(
        `/workout-sessions?${qs.toString()}`,
        { signal },
      )
    },
    updateHistory: (sessionId: string, payload: UpdateWorkoutHistoryPayload) =>
      apiClient.put<WorkoutSessionDetailDto>(`/workout-sessions/${sessionId}`, payload),
    deleteHistory: (sessionId: string) =>
      apiClient.delete<void>(`/workout-sessions/${sessionId}`),
    start: (payload: {
      id?: string
      workoutPlanId?: string
      workoutDayId?: string
      title?: string
    }) => apiClient.post<WorkoutSessionDetailDto>('/workout-sessions', payload),
    active: async (signal?: AbortSignal): Promise<WorkoutSessionDetailDto | null> => {
      const res = await apiClient.get<WorkoutSessionDetailDto | undefined>('/workout-sessions/active', { signal })
      return res ?? null
    },
    get: (sessionId: string, signal?: AbortSignal) =>
      apiClient.get<WorkoutSessionDetailDto>(`/workout-sessions/${sessionId}`, { signal }),
    pause: (sessionId: string) =>
      apiClient.post<WorkoutSessionDetailDto>(`/workout-sessions/${sessionId}/pause`),
    resume: (sessionId: string) =>
      apiClient.post<WorkoutSessionDetailDto>(`/workout-sessions/${sessionId}/resume`),
    abandon: (sessionId: string) =>
      apiClient.post<void>(`/workout-sessions/${sessionId}/abandon`),
    upsertSet: (sessionId: string, setId: string, payload: UpsertWorkoutSetPayload) =>
      apiClient.put<WorkoutSetDto>(`/workout-sessions/${sessionId}/sets/${setId}`, payload),
    deleteSet: (sessionId: string, setId: string) =>
      apiClient.delete<void>(`/workout-sessions/${sessionId}/sets/${setId}`),
    complete: (sessionId: string, payload?: { notes?: string; rating?: number }) =>
      apiClient.post<WorkoutSessionDetailDto>(`/workout-sessions/${sessionId}/complete`, payload),
  },
  analytics: {
    overview: (period: AnalyticsPeriod = '30D', signal?: AbortSignal) =>
      apiClient.get<AnalyticsOverviewDto>(`/analytics/overview?period=${period}`, { signal }),
    body: (period: AnalyticsPeriod = '30D', signal?: AbortSignal) =>
      apiClient.get<BodyProgressDto>(`/analytics/body?period=${period}`, { signal }),
    strengthExercises: (signal?: AbortSignal) =>
      apiClient.get<StrengthExerciseOptionDto[]>('/analytics/strength/exercises', { signal }),
    exerciseStrength: (exerciseId: string, period: AnalyticsPeriod = '90D', signal?: AbortSignal) =>
      apiClient.get<ExerciseStrengthDto>(`/analytics/strength/${exerciseId}?period=${period}`, { signal }),
    personalRecords: (page = 0, size = 10, signal?: AbortSignal) =>
      apiClient.get<PageResponseDto<PersonalRecordItemDto>>(
        `/analytics/personal-records?page=${page}&size=${size}`,
        { signal },
      ),
    workouts: (period: AnalyticsPeriod = '30D', signal?: AbortSignal) =>
      apiClient.get<WorkoutAnalyticsDto>(`/analytics/workouts?period=${period}`, { signal }),
    muscles: (period: AnalyticsPeriod = '30D', signal?: AbortSignal) =>
      apiClient.get<MuscleAnalyticsDto>(`/analytics/muscles?period=${period}`, { signal }),
    insights: (signal?: AbortSignal) =>
      apiClient.get<InsightsDto>('/analytics/insights', { signal }),
  },
  gamification: {
    summary: (signal?: AbortSignal) =>
      apiClient.get<GamificationSummaryDto>('/gamification/summary', { signal }),
    achievements: (params?: { category?: string; tier?: string }, signal?: AbortSignal) => {
      const qs = new URLSearchParams()
      if (params?.category && params.category !== 'ALL') qs.set('category', params.category)
      if (params?.tier && params.tier !== 'ALL') qs.set('tier', params.tier)
      const q = qs.toString()
      return apiClient.get<AchievementItemDto[]>(
        q ? `/gamification/achievements?${q}` : '/gamification/achievements',
        { signal },
      )
    },
    xpLedger: (page = 0, size = 20, signal?: AbortSignal) =>
      apiClient.get<PageResponseDto<XpLedgerItemDto>>(
        `/gamification/xp-ledger?page=${page}&size=${size}`,
        { signal },
      ),
  },
  nutrition: {
    foods: (
      params: { q?: string; category?: string; vegOnly?: boolean; page?: number; size?: number },
      signal?: AbortSignal,
    ) => {
      const qs = new URLSearchParams()
      if (params.q?.trim()) qs.set('q', params.q.trim())
      if (params.category && params.category !== 'ALL') qs.set('category', params.category)
      if (params.vegOnly) qs.set('vegOnly', 'true')
      qs.set('page', String(params.page ?? 0))
      qs.set('size', String(params.size ?? 20))
      return apiClient.get<PageResponseDto<FoodDto>>(`/nutrition/foods?${qs.toString()}`, { signal })
    },
    createFood: (payload: UpsertFoodPayload) =>
      apiClient.post<FoodDto>('/nutrition/foods', payload),
    archiveFood: (foodId: string) =>
      apiClient.delete<void>(`/nutrition/foods/${foodId}`),
    daily: (date?: string, signal?: AbortSignal) =>
      apiClient.get<DailyNutritionDto>(
        date ? `/nutrition/daily?date=${date}` : '/nutrition/daily',
        { signal },
      ),
    logMeal: (payload: {
      foodId: string
      localDate?: string
      mealType: 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'CUSTOM'
      servingId?: string
      quantity: number
      overrideGrams?: number
      notes?: string
    }) => apiClient.post<MealEntryDto>('/nutrition/meals', payload),
    updateMeal: (entryId: string, payload: { quantity: number; grams?: number; notes?: string }) =>
      apiClient.put<MealEntryDto>(`/nutrition/meals/${entryId}`, payload),
    deleteMeal: (entryId: string) =>
      apiClient.delete<void>(`/nutrition/meals/${entryId}`),
    updateWater: (amountMl: number, localDate?: string) =>
      apiClient.put<{ waterMl: number }>('/nutrition/water', { amountMl, localDate }),
    targets: (signal?: AbortSignal) =>
      apiClient.get<NutritionTargetsDto>('/nutrition/targets', { signal }),
    updateTargets: (payload: NutritionTargetsDto) =>
      apiClient.put<NutritionTargetsDto>('/nutrition/targets', payload),
    history: (period: AnalyticsPeriod = '30D', signal?: AbortSignal) =>
      apiClient.get<NutritionHistoryDto>(`/nutrition/history?period=${period}`, { signal }),
  },
  ai: {
    status: (signal?: AbortSignal) => apiClient.get<AiStatusDto>('/ai/status', { signal }),
    createConversation: (title?: string) =>
      apiClient.post<AiConversationSummaryDto>('/ai/conversations', { title }),
    listConversations: (page = 0, size = 30, signal?: AbortSignal) =>
      apiClient.get<PageResponseDto<AiConversationSummaryDto>>(
        `/ai/conversations?page=${page}&size=${size}`,
        { signal },
      ),
    getConversation: (id: string, signal?: AbortSignal) =>
      apiClient.get<AiConversationDetailDto>(`/ai/conversations/${id}`, { signal }),
    renameConversation: (id: string, title: string) =>
      apiClient.patch<AiConversationSummaryDto>(`/ai/conversations/${id}`, { title }),
    deleteConversation: (id: string) =>
      apiClient.delete<void>(`/ai/conversations/${id}`),
    sendMessage: (conversationId: string, content: string) =>
      apiClient.post<AiSendMessageResponseDto>(`/ai/conversations/${conversationId}/messages`, { content }),
  },
}
