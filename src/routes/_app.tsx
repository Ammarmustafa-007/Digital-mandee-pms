import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ShieldOff } from 'lucide-react'
import { useAuth } from '@/modules/auth/AuthContext'
import { AppShell } from '@/components/layout/AppShell'
import { BrandLogo } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/primitives'

export const Route = createFileRoute('/_app')({
  component: AuthenticatedLayout,
})

function AuthenticatedLayout() {
  const navigate = useNavigate()
  const { session, profile, loading, profileError, signOut } = useAuth()

  React.useEffect(() => {
    if (!loading && !session) {
      void navigate({ to: '/', replace: true })
    }
  }, [loading, session, navigate])

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background p-6">
        <BrandLogo />
        <div className="w-full max-w-md space-y-2.5">
          <Skeleton className="h-4 w-3/4 mx-auto" />
          <Skeleton className="h-4 w-1/2 mx-auto" />
        </div>
      </div>
    )
  }

  if (!session) {
    return null
  }

  if (!profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <BrandLogo />
        <div className="max-w-md rounded-2xl border border-border bg-card p-6 space-y-3">
          <h2 className="font-display text-lg font-bold">Profile Pending</h2>
          <p className="text-xs text-muted-foreground">
            {profileError ??
              'Your user account exists, but no PMS profile row was found yet. Contact your Admin.'}
          </p>
          <Button type="button" variant="outline" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </div>
    )
  }

  if (!profile.is_active) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/12 text-destructive">
          <ShieldOff className="h-6 w-6" />
        </div>
        <div className="max-w-md space-y-2">
          <h2 className="font-display text-xl font-bold">Account Deactivated</h2>
          <p className="text-sm text-muted-foreground">
            Your Digital Mandee PMS account has been deactivated by an Administrator.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    )
  }

  return <AppShell />
}
