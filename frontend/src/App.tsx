import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/features/auth/AuthContext'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { AppLayout } from '@/layouts/AppLayout'
import { AuthLayout } from '@/layouts/AuthLayout'
import { ToastRegion } from '@/components/ui/toast-region'
import { Button } from '@/components/ui/button'
import { LandingPage } from '@/pages/LandingPage'
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '@/pages/AuthPages'
import { OnboardingPage } from '@/pages/OnboardingPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { WorkoutsPage } from '@/pages/WorkoutsPage'
import { ActiveWorkoutPage } from '@/pages/ActiveWorkoutPage'
import { ExercisesPage } from '@/pages/ExercisesPage'
import { AnalyticsPage } from '@/pages/AnalyticsPage'
import { AchievementsPage } from '@/pages/AchievementsPage'
import { NutritionPage } from '@/pages/NutritionPage'
import { AiAssistantPage } from '@/pages/AiAssistantPage'
import { ProfileSettingsPage } from '@/pages/ProfileSettingsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col items-center justify-center px-4 text-center gap-4">
      <p className="text-6xl font-extrabold text-lime tabular-nums">404</p>
      <h1 className="text-xl font-bold">Page not found</h1>
      <p className="text-xs text-secondary max-w-sm">
        The route you opened does not exist in this FitUs workspace.
      </p>
      <Button variant="lime" asChild>
        <Link to="/dashboard">Go to Dashboard</Link>
      </Button>
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />

            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/workouts/active/:sessionId" element={<ActiveWorkoutPage />} />

              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/workouts" element={<WorkoutsPage />} />
                <Route path="/exercises" element={<ExercisesPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/achievements" element={<AchievementsPage />} />
                <Route path="/nutrition" element={<NutritionPage />} />
                <Route path="/assistant" element={<AiAssistantPage />} />
                <Route path="/profile" element={<ProfileSettingsPage initialTab="profile" />} />
                <Route path="/settings" element={<ProfileSettingsPage initialTab="settings" />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <ToastRegion />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
