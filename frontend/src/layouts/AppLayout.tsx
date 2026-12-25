import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Bell,
  BarChart3,
  Bot,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Home,
  Library,
  LogOut,
  Menu,
  Play,
  Settings,
  Trophy,
  User,
  Utensils,
  X,
} from 'lucide-react'
import { FitUsLogo } from '@/components/common/FitUsLogo'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/features/auth/AuthContext'
import { fitusApi } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, getInitials } from '@/lib/utils'

const PRIMARY_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/workouts', label: 'Workouts', icon: Dumbbell },
  { to: '/exercises', label: 'Exercises', icon: Library },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/achievements', label: 'Achievements', icon: Trophy },
  { to: '/nutrition', label: 'Nutrition', icon: Utensils },
  { to: '/assistant', label: 'AI Coach', icon: Bot },
]

const SECONDARY_NAV = [
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const MOBILE_NAV = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/workouts', label: 'Workouts', icon: Dumbbell },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/nutrition', label: 'Nutrition', icon: Utensils },
  { to: '/profile', label: 'Profile', icon: User },
]

export function AppLayout() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const profile = useFitUsStore((s) => s.profile)
  const notifications = useFitUsStore((s) => s.notifications)
  const sidebarCollapsed = useFitUsStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useFitUsStore((s) => s.toggleSidebar)
  const markAllNotificationsRead = useFitUsStore((s) => s.markAllNotificationsRead)

  const displayName = user?.displayName || profile.name
  const currentLevel = user?.currentLevel ?? profile.level
  const totalXp = user?.totalXp ?? 0

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const [notifOpen, setNotifOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const unreadCount = notifications.filter((n) => !n.read).length

  const activeSessionQuery = useQuery({
    queryKey: queryKeys.workouts.activeSession,
    queryFn: ({ signal }) => fitusApi.workoutSessions.active(signal),
    retry: false,
  })
  const activeSession = activeSessionQuery.data

  const handleStartWorkoutCta = () => {
    if (activeSession) {
      navigate(`/workouts/active/${activeSession.id}`)
      return
    }
    navigate('/workouts')
  }

  return (
    <div className="min-h-screen bg-canvas text-primary flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex fixed inset-y-0 left-0 z-30 flex-col border-r border-border-subtle bg-recessed/95 backdrop-blur-md transition-all duration-200',
          sidebarCollapsed ? 'w-[76px]' : 'w-[244px]',
        )}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b border-border-subtle">
          <NavLink to="/dashboard" className="focus:outline-none">
            <FitUsLogo compact={sidebarCollapsed} />
          </NavLink>
          <button
            type="button"
            onClick={toggleSidebar}
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-lg text-secondary hover:bg-elevated hover:text-primary"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Primary">
          <div className="space-y-1">
            {PRIMARY_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                    isActive
                      ? 'bg-lime-soft text-lime ring-1 ring-lime/25'
                      : 'text-secondary hover:bg-elevated hover:text-primary',
                    sidebarCollapsed && 'justify-center px-0',
                  )
                }
                title={sidebarCollapsed ? label : undefined}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {!sidebarCollapsed && <span>{label}</span>}
              </NavLink>
            ))}
          </div>

          <div className="space-y-1 border-t border-border-subtle pt-4">
            {SECONDARY_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                    isActive
                      ? 'bg-purple-soft text-purple-bright ring-1 ring-purple/30'
                      : 'text-secondary hover:bg-elevated hover:text-primary',
                    sidebarCollapsed && 'justify-center px-0',
                  )
                }
                title={sidebarCollapsed ? label : undefined}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {!sidebarCollapsed && <span>{label}</span>}
              </NavLink>
            ))}
          </div>
        </nav>

        {!sidebarCollapsed && (
          <div className="m-3 rounded-2xl border border-border-subtle bg-surface p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-primary">Level {currentLevel}</span>
              <span className="text-purple-bright font-semibold tabular-nums">
                {totalXp} XP
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-recessed py-2 text-xs font-medium text-secondary transition-colors hover:border-danger/40 hover:text-danger"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-surface border-r border-border-strong p-4">
            <div className="flex items-center justify-between pb-4 border-b border-border-subtle">
              <FitUsLogo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-secondary hover:bg-elevated hover:text-primary"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1 flex-1 overflow-y-auto">
              {[...PRIMARY_NAV, ...SECONDARY_NAV].map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium',
                      isActive
                        ? 'bg-lime-soft text-lime ring-1 ring-lime/25'
                        : 'text-secondary hover:bg-elevated hover:text-primary',
                    )
                  }
                >
                  <Icon className="h-[18px] w-[18px]" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
            <NavLink
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-4 rounded-xl border border-border-subtle px-3 py-2 text-center text-xs font-medium text-secondary hover:text-primary"
            >
              View Marketing Home
            </NavLink>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={cn(
          'flex min-h-screen flex-1 flex-col transition-all duration-200 w-full min-w-0',
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[244px]',
        )}
      >
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border-subtle bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-surface text-secondary hover:text-primary"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="lg:hidden">
              <FitUsLogo />
            </div>
            <div className="hidden lg:flex items-center gap-2 text-xs text-muted">
              <Badge variant="lime" className="text-[10px]">Phase 4 Live</Badge>
              <span>Auth, profiles, goals, exercises &amp; workouts connected</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              size="sm"
              variant="lime"
              onClick={handleStartWorkoutCta}
              className="hidden sm:inline-flex"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {activeSession ? 'Resume Workout' : 'Start Workout'}
            </Button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-surface text-secondary transition-colors hover:border-border-strong hover:text-primary"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-lime ring-2 ring-surface" />
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-card border border-border-strong bg-surface p-3 shadow-2xl">
                    <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                      <span className="text-xs font-semibold text-primary">
                        Notifications ({unreadCount} unread)
                      </span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-lime hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="mt-2 space-y-2 max-h-72 overflow-y-auto">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            'rounded-xl border p-2.5 text-left',
                            n.read
                              ? 'border-border-subtle bg-recessed/50'
                              : 'border-lime/25 bg-lime-soft/50',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-primary">{n.title}</span>
                            <span className="text-[10px] text-muted shrink-0">{n.timeLabel}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-secondary">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile chip */}
            <NavLink
              to="/profile"
              className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface p-1 pr-2.5 transition-colors hover:border-border-strong"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-lime to-purple text-xs font-extrabold text-canvas">
                {getInitials(displayName)}
              </span>
              <span className="hidden sm:flex flex-col leading-tight">
                <span className="text-xs font-semibold text-primary">
                  {displayName.split(' ')[0]}
                </span>
                <span className="text-[10px] text-muted">Lv. {currentLevel}</span>
              </span>
            </NavLink>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile"
        className="fixed bottom-0 inset-x-0 z-30 flex h-16 items-center justify-around border-t border-border-subtle bg-recessed/95 backdrop-blur-md lg:hidden"
      >
        {MOBILE_NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 px-2 py-1 text-[10px] font-medium transition-colors',
                isActive ? 'text-lime' : 'text-secondary',
              )
            }
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
