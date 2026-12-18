import * as React from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { z } from 'zod'
import { Eye, EyeOff, Lock, Mail, ArrowRight, ShieldCheck, Sparkles, Clock } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from './AuthContext'
import { BrandLogo } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import { useUIStore } from '@/stores/uiStore'
import { Sun, Moon } from 'lucide-react'

const loginSchema = z.object({
  email: z.string().email('Enter a valid Digital Mandee email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export function LoginPage() {
  const { signIn } = useAuth()
  const { theme, toggleTheme } = useUIStore()
  const prefersReduced = useReducedMotion()

  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Invalid credentials')
      return
    }
    setSubmitting(true)
    try {
      await signIn(parsed.data.email, parsed.data.password)
      toast.success('Welcome back to Digital Mandee PMS')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed'
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* Ambient Brand Gradient Blobs */}
      <motion.div
        aria-hidden
        animate={
          prefersReduced
            ? undefined
            : { x: [0, 18, -10, 0], y: [0, -14, 10, 0], scale: [1, 1.04, 0.98, 1] }
        }
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#F1582E]/16 blur-3xl"
      />
      <motion.div
        aria-hidden
        animate={
          prefersReduced
            ? undefined
            : { x: [0, -20, 12, 0], y: [0, 16, -12, 0], scale: [1, 0.97, 1.05, 1] }
        }
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-[#19A89D]/18 blur-3xl"
      />

      <div className="absolute right-5 top-5 z-10">
        <Button variant="outline" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>

      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="relative z-10 grid w-full max-w-4xl overflow-hidden rounded-3xl border border-border/80 bg-card/90 shadow-2xl backdrop-blur-xl md:grid-cols-[1.05fr_1fr]"
      >
        {/* Left Brand Showcase */}
        <div className="relative hidden flex-col justify-between bg-gradient-to-br from-[#F1582E]/10 via-card to-[#19A89D]/12 p-8 md:flex">
          <div>
            <BrandLogo />
            <h1 className="mt-8 font-display text-3xl font-bold tracking-tight text-foreground">
              Agency velocity,
              <br />
              <span className="bg-gradient-to-r from-[#F1582E] to-[#19A89D] bg-clip-text text-transparent">
                zero reload friction.
              </span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Unified workspace for Creative, Content, Social, Performance, and Operations
              teams at Digital Mandee.
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                icon: ShieldCheck,
                title: 'Strict Role Hierarchy',
                desc: 'Admin → HOD → Team Lead → Junior enforced by Postgres RLS',
                color: '#F1582E',
              },
              {
                icon: Clock,
                title: 'Live Time & Delivery Tracking',
                desc: 'Single-click task timers, checklists, and on-time insights',
                color: '#19A89D',
              },
              {
                icon: Sparkles,
                title: 'Instant Realtime Sync',
                desc: 'Background updates without losing your filters or scroll',
                color: '#8B5CF6',
              },
            ].map((item, idx) => (
              <motion.div
                key={item.title}
                initial={prefersReduced ? undefined : { opacity: 0, x: -10 }}
                animate={prefersReduced ? undefined : { opacity: 1, x: 0 }}
                transition={{ delay: 0.12 + idx * 0.08 }}
                className="flex items-start gap-3 rounded-2xl border border-border/60 bg-background/60 p-3"
              >
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${item.color}18`, color: item.color }}
                >
                  <item.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">{item.title}</p>
                  <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Right Sign In Form */}
        <div className="flex flex-col justify-center p-7 sm:p-10">
          <div className="mb-6 md:hidden">
            <BrandLogo />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight">Sign in</h2>
            <p className="text-sm text-muted-foreground">
              Enter your Digital Mandee workspace credentials
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Work Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@digitalmandee.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-2 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {errorMsg}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? (
                'Signing in...'
              ) : (
                <>
                  Continue to Workspace
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-[11px] text-muted-foreground">
            Accounts are provisioned by your workspace Administrator.
          </p>
        </div>
      </motion.div>
    </div>
  )
}
