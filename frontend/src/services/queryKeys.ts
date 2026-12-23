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
} as const
