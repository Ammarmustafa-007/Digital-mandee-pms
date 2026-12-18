import { motion } from 'motion/react'
import { Check, Star } from 'lucide-react'
import type { Department } from '@/types/pms'
import { cn } from '@/lib/utils'

/**
 * Tick one or more departments. Order matters: the first ticked department is the
 * person's primary one (shown with a star); clicking the star of another selected
 * department makes it primary.
 */
export function DepartmentMultiSelect({
  departments,
  value,
  onChange,
  disabled,
}: {
  departments: Department[]
  value: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
}) {
  const selected = new Set(value)

  const toggle = (id: string) => {
    onChange(selected.has(id) ? value.filter((v) => v !== id) : [...value, id])
  }

  const makePrimary = (id: string) => {
    onChange([id, ...value.filter((v) => v !== id)])
  }

  if (departments.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
        No departments yet. Create one under Departments first.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Departments">
        {departments.map((d) => {
          const isOn = selected.has(d.id)
          const isPrimary = value[0] === d.id
          return (
            <div
              key={d.id}
              className={cn(
                'group relative flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs transition-all',
                isOn
                  ? 'border-transparent bg-[color-mix(in_oklab,var(--dept)_12%,transparent)] ring-1 ring-[color-mix(in_oklab,var(--dept)_55%,transparent)]'
                  : 'border-border hover:border-foreground/20 hover:bg-muted/50',
                disabled && 'pointer-events-none opacity-60',
              )}
              style={{ ['--dept' as string]: d.color }}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={isOn}
                onClick={() => toggle(d.id)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors',
                    isOn ? 'border-transparent text-white' : 'border-muted-foreground/40',
                  )}
                  style={isOn ? { backgroundColor: d.color } : undefined}
                >
                  {isOn && (
                    <motion.span
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 600, damping: 26 }}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </motion.span>
                  )}
                </span>
                <span className={cn('truncate', isOn ? 'font-semibold' : 'text-muted-foreground')}>
                  {d.name}
                </span>
              </button>

              {isOn && value.length > 1 && (
                <button
                  type="button"
                  onClick={() => makePrimary(d.id)}
                  title={isPrimary ? 'Primary department' : 'Make primary'}
                  aria-label={isPrimary ? `${d.name} is primary` : `Make ${d.name} primary`}
                  className={cn(
                    'shrink-0 rounded-md p-0.5 transition-colors cursor-pointer',
                    isPrimary
                      ? 'text-amber-500'
                      : 'text-muted-foreground/40 hover:text-amber-500 opacity-0 group-hover:opacity-100 focus:opacity-100',
                  )}
                >
                  <Star className="h-3.5 w-3.5" fill={isPrimary ? 'currentColor' : 'none'} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">
        {value.length === 0
          ? 'Tick every department this person works in or leads.'
          : value.length === 1
            ? '1 department selected.'
            : `${value.length} departments selected · ★ marks the primary one.`}
      </p>
    </div>
  )
}
