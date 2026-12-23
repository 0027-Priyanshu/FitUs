import { apiClient, refreshAccessToken } from './apiClient'
import { tokenStore } from './tokenStore'

// Backend-aligned DTO contracts (replace with openapi-typescript output when generated)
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
}
