import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/services/apiClient'
import { fitusApi, type CurrentUserDto } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { tokenStore } from '@/services/tokenStore'

interface AuthContextValue {
  user: CurrentUserDto | null
  isAuthenticated: boolean
  isLoading: boolean
  authError: string | null
  refreshUser: () => Promise<CurrentUserDto | null>
  login: (email: string, password: string) => Promise<CurrentUserDto>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<CurrentUserDto | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  const clearClientSession = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  const refreshUser = useCallback(async (): Promise<CurrentUserDto | null> => {
    try {
      const me = await fitusApi.users.me()
      setUser(me)
      queryClient.setQueryData(queryKeys.auth.me, me)
      setAuthError(null)
      return me
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearClientSession()
        return null
      }
      setAuthError(err instanceof Error ? err.message : 'Unable to load session.')
      return null
    }
  }, [clearClientSession, queryClient])

  useEffect(() => {
    tokenStore.setSessionClearedListener(() => {
      setUser(null)
      queryClient.clear()
    })

    let cancelled = false
    const restoreSession = async () => {
      try {
        const renewed = await fitusApi.auth.refresh()
        if (!cancelled && renewed) {
          await refreshUser()
        }
      } catch {
        if (!cancelled) {
          clearClientSession()
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void restoreSession()
    return () => {
      cancelled = true
      tokenStore.setSessionClearedListener(null)
    }
  }, [clearClientSession, queryClient, refreshUser])

  const login = useCallback(
    async (email: string, password: string): Promise<CurrentUserDto> => {
      await fitusApi.auth.login({ email, password })
      const me = await fitusApi.users.me()
      setUser(me)
      queryClient.setQueryData(queryKeys.auth.me, me)
      setAuthError(null)
      return me
    },
    [queryClient],
  )

  const logout = useCallback(async () => {
    await fitusApi.auth.logout()
    clearClientSession()
  }, [clearClientSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      authError,
      refreshUser,
      login,
      logout,
    }),
    [user, isLoading, authError, refreshUser, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.')
  }
  return ctx
}
