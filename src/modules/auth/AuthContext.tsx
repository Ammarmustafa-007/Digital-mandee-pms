import * as React from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { subscribeToPmsRealtime } from '@/lib/realtime'
import { fetchMyProfile, fetchAssignableProfiles, fetchProfiles } from '@/modules/users/api'
import { fetchDepartments } from '@/modules/departments/api'
import { fetchCategories } from '@/modules/categories/api'
import { fetchTasks } from '@/modules/tasks/api'
import { fetchActiveTimer } from '@/modules/time/api'
import { fetchNotifications } from '@/modules/notifications/api'
import { departmentKeys } from '@/modules/departments/queries'
import { categoryKeys } from '@/modules/categories/queries'
import { taskKeys } from '@/modules/tasks/queries'
import { userKeys } from '@/modules/users/queries'
import { timeKeys } from '@/modules/time/queries'
import { notificationKeys } from '@/modules/notifications/queries'
import { useTimerStore } from '@/stores/timerStore'
import type { Profile } from '@/types/pms'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  profileError: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient()
  const hydrateTimer = useTimerStore((s) => s.hydrateFromTimeLog)
  const resetTimer = useTimerStore((s) => s.reset)

  const [session, setSession] = React.useState<Session | null>(null)
  const [profile, setProfile] = React.useState<Profile | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [profileError, setProfileError] = React.useState<string | null>(null)

  const loadProfileAndPreload = React.useCallback(
    async (userId: string) => {
      try {
        setProfileError(null)
        const prof = await fetchMyProfile(userId)
        setProfile(prof)

        if (prof && prof.is_active) {
          // Preload essential data after login (Section 2d)
          const tasks: Promise<unknown>[] = [
            qc.prefetchQuery({ queryKey: departmentKeys.list(), queryFn: fetchDepartments }),
            qc.prefetchQuery({ queryKey: categoryKeys.list(), queryFn: fetchCategories }),
            qc.prefetchQuery({ queryKey: taskKeys.list(), queryFn: fetchTasks }),
            qc.prefetchQuery({
              queryKey: notificationKeys.list(prof.id),
              queryFn: () => fetchNotifications(prof.id),
            }),
            qc.prefetchQuery({
              queryKey: timeKeys.active(prof.id),
              queryFn: async () => {
                const active = await fetchActiveTimer(prof.id)
                hydrateTimer(active)
                return active
              },
            }),
          ]

          if (prof.role !== 'junior') {
            tasks.push(
              qc.prefetchQuery({ queryKey: userKeys.list(), queryFn: fetchProfiles }),
              qc.prefetchQuery({
                queryKey: userKeys.assignable(),
                queryFn: fetchAssignableProfiles,
              }),
            )
          }

          void Promise.allSettled(tasks)
        }
      } catch (err) {
        setProfileError(err instanceof Error ? err.message : 'Failed to load profile')
      }
    },
    [qc, hydrateTimer],
  )

  React.useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      if (data.session?.user) {
        await loadProfileAndPreload(data.session.user.id)
      } else {
        setProfile(null)
      }
      if (mounted) setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted || event === 'INITIAL_SESSION') return // handled by getSession above
      setSession(nextSession)
      if (!nextSession?.user) {
        setProfile(null)
        resetTimer()
        qc.clear()
        setLoading(false)
        return
      }
      // Token refreshes don't change who is signed in — skip the profile reload.
      if (event === 'TOKEN_REFRESHED') return
      // Never await Supabase calls inside this callback (supabase-js holds an auth
      // lock here and nested queries can deadlock). Defer to the next tick instead.
      const userId = nextSession.user.id
      setLoading(true)
      setTimeout(() => {
        void loadProfileAndPreload(userId).finally(() => {
          if (mounted) setLoading(false)
        })
      }, 0)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [loadProfileAndPreload, qc, resetTimer])

  React.useEffect(() => {
    if (!profile?.id || !profile.is_active) return
    const unsubscribe = subscribeToPmsRealtime(profile.id)
    return () => unsubscribe()
  }, [profile?.id, profile?.is_active])

  const signIn = React.useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) throw error
  }, [])

  const signOut = React.useCallback(async () => {
    await supabase.auth.signOut()
    setProfile(null)
    resetTimer()
    qc.clear()
  }, [qc, resetTimer])

  const refreshProfile = React.useCallback(async () => {
    if (session?.user?.id) {
      await loadProfileAndPreload(session.user.id)
    }
  }, [session?.user?.id, loadProfileAndPreload])

  const value = React.useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      profileError,
      signIn,
      signOut,
      refreshProfile,
    }),
    [session, profile, loading, profileError, signIn, signOut, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
