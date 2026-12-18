import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useAuth } from '@/modules/auth/AuthContext'
import { LoginPage } from '@/modules/auth/LoginPage'
import { BrandLogo } from '@/components/BrandLogo'

export const Route = createFileRoute('/')({
  component: IndexRoute,
})

function IndexRoute() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()

  React.useEffect(() => {
    // Any signed-in session leaves the login page; the /_app layout shows the
    // "profile pending" / "deactivated" states instead of silently staying here.
    if (!loading && session) {
      void navigate({ to: '/dashboard', replace: true })
    }
  }, [loading, session, navigate])

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <BrandLogo />
        <p className="text-xs text-muted-foreground">Loading Digital Mandee PMS...</p>
      </div>
    )
  }

  return <LoginPage />
}
