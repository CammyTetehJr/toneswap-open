import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { authApi, UserInfo } from '../lib/api'
import { analytics } from '../lib/analytics'
import { isPaying, onTrial } from '../lib/plan'
import { clearSnapshots } from '../lib/pageSnapshot'
import { storage } from '../lib/storage'

interface AuthContextValue {
  user: UserInfo | null
  isLoading: boolean
  login: (token: string, user: UserInfo) => void
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

// index.html sets .ts-has-token on first paint to hide signed-out buttons
// before hydration; keep it in step with the real auth state afterwards.
function syncHasTokenClass(hasToken: boolean) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('ts-has-token', hasToken)
}

// The last /auth/me result, so a reload draws the signed-in page at once while
// the session is re-checked. Only read alongside a token; cleared on a 401.
const USER_CACHE_KEY = 'ts_user'

function readCachedUser(): UserInfo | null {
  if (!storage.get('ts_token')) return null
  try {
    const raw = storage.get(USER_CACHE_KEY)
    return raw ? (JSON.parse(raw) as UserInfo) : null
  } catch {
    return null
  }
}

function writeCachedUser(u: UserInfo | null) {
  if (u) storage.set(USER_CACHE_KEY, JSON.stringify(u))
  else {
    storage.remove(USER_CACHE_KEY)
    clearSnapshots()
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<UserInfo | null>(readCachedUser)
  // Loading only when there is a token but nothing cached to draw with.
  const [isLoading, setIsLoading] = useState(() => !!storage.get('ts_token') && !readCachedUser())

  const setUser = useCallback((u: UserInfo | null) => {
    setUserState(u)
    writeCachedUser(u)
  }, [])

  const refreshUser = useCallback(async () => {
    const token = storage.get('ts_token')
    if (!token) {
      setUser(null)
      setIsLoading(false)
      syncHasTokenClass(false)
      return
    }
    try {
      const u = await authApi.me()
      setUser(u)
    } catch (err: unknown) {
      // Only a rejected session signs you out, not a network or server error.
      if ((err as { status?: number })?.status === 401) {
        storage.remove('ts_token')
        setUser(null)
        syncHasTokenClass(false)
      }
    } finally {
      setIsLoading(false)
    }
  }, [setUser])

  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  // Re-identify on every user change so PostHog's plan properties stay current.
  useEffect(() => {
    if (!user) return
    const plan = isPaying(user) ? 'pro' : onTrial(user) ? 'trial' : 'free'
    analytics.identify(user.id, user.email, plan, user.subscription_status)
  }, [user])

  const login = (token: string, userData: UserInfo) => {
    storage.set('ts_token', token)
    setUser(userData)
    syncHasTokenClass(true)
  }

  const logout = () => {
    storage.remove('ts_token')
    setUser(null)
    syncHasTokenClass(false)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
