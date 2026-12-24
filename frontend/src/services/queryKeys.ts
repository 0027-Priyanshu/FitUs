export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  profile: {
    me: ['profile', 'me'] as const,
    weightHistory: ['profile', 'me', 'weight-history'] as const,
  },
  goals: {
    all: ['goals'] as const,
    detail: (goalId: string) => ['goals', goalId] as const,
  },
  exercises: {
    muscleGroups: ['exercises', 'muscle-groups'] as const,
    list: (params: Record<string, string | number | undefined>) => ['exercises', 'list', params] as const,
    detail: (id: string) => ['exercises', 'detail', id] as const,
  },
  workouts: {
    plans: (includeTemplates = false) => ['workout-plans', { includeTemplates }] as const,
    planDetail: (planId: string) => ['workout-plans', 'detail', planId] as const,
    schedule: (weekStart?: string) => ['workouts', 'schedule', weekStart ?? 'current'] as const,
    activeSession: ['workout-sessions', 'active'] as const,
    sessionDetail: (sessionId: string) => ['workout-sessions', 'detail', sessionId] as const,
    history: (params: Record<string, string | number | undefined>) => ['workout-sessions', 'history', params] as const,
  },
} as const
