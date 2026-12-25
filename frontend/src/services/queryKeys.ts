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
  analytics: {
    overview: (period: string) => ['analytics', 'overview', period] as const,
    body: (period: string) => ['analytics', 'body', period] as const,
    strengthExercises: ['analytics', 'strength', 'exercises'] as const,
    strength: (exerciseId: string, period: string) => ['analytics', 'strength', exerciseId, period] as const,
    personalRecords: (page: number, size: number) => ['analytics', 'personal-records', page, size] as const,
    workouts: (period: string) => ['analytics', 'workouts', period] as const,
    muscles: (period: string) => ['analytics', 'muscles', period] as const,
    insights: ['analytics', 'insights'] as const,
  },
  gamification: {
    summary: ['gamification', 'summary'] as const,
    achievements: (category?: string, tier?: string) => ['gamification', 'achievements', category ?? 'ALL', tier ?? 'ALL'] as const,
    xpLedger: (page: number, size: number) => ['gamification', 'xp-ledger', page, size] as const,
  },
  nutrition: {
    foods: (q?: string, category?: string, vegOnly?: boolean, page?: number) =>
      ['nutrition', 'foods', q ?? '', category ?? 'ALL', Boolean(vegOnly), page ?? 0] as const,
    daily: (date?: string) => ['nutrition', 'daily', date ?? 'today'] as const,
    targets: ['nutrition', 'targets'] as const,
    history: (period: string) => ['nutrition', 'history', period] as const,
  },
  ai: {
    status: ['ai', 'status'] as const,
    conversations: ['ai', 'conversations'] as const,
    conversationDetail: (id: string) => ['ai', 'conversations', id] as const,
  },
} as const
