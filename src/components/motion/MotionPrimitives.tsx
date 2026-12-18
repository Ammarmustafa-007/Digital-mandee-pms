import * as React from 'react'
import { motion, useReducedMotion, animate } from 'motion/react'
import { cn } from '@/lib/utils'

export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
      transition={
        prefersReduced
          ? { duration: 0.12 }
          : { type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }
      }
      className={cn('w-full', className)}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedNumber({
  value,
  suffix = '',
  decimals = 0,
  className,
}: {
  value: number
  suffix?: string
  decimals?: number
  className?: string
}) {
  const prefersReduced = useReducedMotion()
  const [display, setDisplay] = React.useState(value)
  const prevRef = React.useRef(value)

  React.useEffect(() => {
    if (prefersReduced) {
      setDisplay(value)
      prevRef.current = value
      return
    }
    const from = prevRef.current
    const controls = animate(from, value, {
      duration: 0.55,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest),
      onComplete: () => {
        prevRef.current = value
        setDisplay(value)
      },
    })
    return () => controls.stop()
  }, [value, prefersReduced])

  const formatted =
    decimals > 0 ? display.toFixed(decimals) : Math.round(display).toLocaleString()

  return (
    <span className={cn('tabular-nums', className)}>
      {formatted}
      {suffix}
    </span>
  )
}

export function AnimatedCheckmark({
  checked,
  onClick,
  disabled,
}: {
  checked: boolean
  onClick?: () => void
  disabled?: boolean
}) {
  const prefersReduced = useReducedMotion()

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-checked={checked}
      role="checkbox"
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer active:scale-90',
        checked
          ? 'border-[#19A89D] bg-[#19A89D] text-white'
          : 'border-border bg-background hover:border-[#19A89D]/70',
        disabled && 'opacity-50 cursor-not-allowed',
      )}
    >
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-none stroke-current stroke-[2.2]">
        <motion.path
          d="M3.5 8.5L6.5 11.5L12.5 4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{
            pathLength: checked ? 1 : 0,
            opacity: checked ? 1 : 0,
          }}
          transition={{ duration: prefersReduced ? 0.05 : 0.22, ease: 'easeOut' }}
        />
      </svg>
    </button>
  )
}

export function PulseDot({ className }: { className?: string }) {
  const prefersReduced = useReducedMotion()
  return (
    <span className={cn('relative inline-flex h-2.5 w-2.5', className)}>
      {!prefersReduced && (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F1582E] opacity-75" />
      )}
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#F1582E]" />
    </span>
  )
}

export function CelebrationBurst({ active }: { active: boolean }) {
  const prefersReduced = useReducedMotion()
  if (!active || prefersReduced) return null

  const particles = [
    { x: -24, y: -20, color: '#F1582E' },
    { x: 24, y: -18, color: '#19A89D' },
    { x: -16, y: 18, color: '#F59E0B' },
    { x: 18, y: 20, color: '#10B981' },
    { x: 0, y: -28, color: '#8B5CF6' },
    { x: 28, y: 2, color: '#F1582E' },
    { x: -28, y: 0, color: '#19A89D' },
  ]

  return (
    <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center overflow-hidden">
      <div className="relative">
        <motion.div
          initial={{ scale: 0.4, opacity: 0.9 }}
          animate={{ scale: 2.2, opacity: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="h-24 w-24 rounded-full bg-gradient-to-tr from-[#19A89D]/30 to-[#F1582E]/30 blur-md"
        />
        {particles.map((p, i) => (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
            animate={{ x: p.x * 2.4, y: p.y * 2.4, scale: 1.1, opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: i * 0.02 }}
            style={{ backgroundColor: p.color }}
            className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
          />
        ))}
      </div>
    </div>
  )
}
