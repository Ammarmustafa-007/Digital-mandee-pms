import { createRootRoute, Outlet } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { MotionConfig } from 'motion/react'
import { queryClient } from '@/lib/queryClient'
import { AuthProvider } from '@/modules/auth/AuthContext'
import { TooltipProvider } from '@/components/ui/primitives'

export const Route = createRootRoute({
  component: RootComponent,
})

function RootComponent() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider delayDuration={200}>
            <Outlet />
            <Toaster position="bottom-right" richColors closeButton />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </MotionConfig>
  )
}
