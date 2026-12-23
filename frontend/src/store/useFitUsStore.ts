import { create } from 'zustand'
import { INITIAL_MEAL_ENTRIES } from '@/data/nutrition'
import { INITIAL_NOTIFICATIONS, INITIAL_USER_PROFILE } from '@/data/analytics'
import { MOCK_WORKOUT_PLANS } from '@/data/workouts'
import type {
  MealEntry,
  NotificationItem,
  UserProfile,
  WorkoutPlan,
} from '@/types'

interface ToastItem {
  id: string
  title: string
  description?: string
  variant?: 'default' | 'lime' | 'purple' | 'danger'
}

interface FitUsStore {
  profile: UserProfile
  plans: WorkoutPlan[]
  mealEntries: MealEntry[]
  waterMl: number
  notifications: NotificationItem[]
  toasts: ToastItem[]
  sidebarCollapsed: boolean

  // UI/demo actions (local client state only — Phase 3+ connects to Spring Boot API)
  updateProfile: (patch: Partial<UserProfile>) => void
  toggleTheme: () => void
  toggleSidebar: () => void
  addPlan: (plan: WorkoutPlan) => void
  updatePlan: (plan: WorkoutPlan) => void
  addMealEntry: (entry: MealEntry) => void
  removeMealEntry: (id: string) => void
  adjustWater: (deltaMl: number) => void
  markAllNotificationsRead: () => void
  pushToast: (toast: Omit<ToastItem, 'id'>) => void
  dismissToast: (id: string) => void
}

export const useFitUsStore = create<FitUsStore>((set) => ({
  profile: INITIAL_USER_PROFILE,
  plans: MOCK_WORKOUT_PLANS,
  mealEntries: INITIAL_MEAL_ENTRIES,
  waterMl: 2250,
  notifications: INITIAL_NOTIFICATIONS,
  toasts: [],
  sidebarCollapsed: false,

  updateProfile: (patch) =>
    set((state) => {
      const nextTheme = patch.theme ?? state.profile.theme
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', nextTheme)
      }
      return { profile: { ...state.profile, ...patch } }
    }),

  toggleTheme: () =>
    set((state) => {
      const nextTheme = state.profile.theme === 'dark' ? 'light' : 'dark'
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', nextTheme)
      }
      return { profile: { ...state.profile, theme: nextTheme } }
    }),

  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  addPlan: (plan) =>
    set((state) => ({ plans: [plan, ...state.plans] })),

  updatePlan: (plan) =>
    set((state) => ({
      plans: state.plans.map((p) => (p.id === plan.id ? plan : p)),
    })),

  addMealEntry: (entry) =>
    set((state) => ({ mealEntries: [...state.mealEntries, entry] })),

  removeMealEntry: (id) =>
    set((state) => ({
      mealEntries: state.mealEntries.filter((e) => e.id !== id),
    })),

  adjustWater: (deltaMl) =>
    set((state) => ({
      waterMl: Math.max(0, Math.min(6000, state.waterMl + deltaMl)),
    })),

  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),

  pushToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    set((state) => ({ toasts: [...state.toasts.slice(-3), { ...toast, id }] }))
    window.setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
    }, 3800)
  },

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}))
