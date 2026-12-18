import { format, isToday, isTomorrow } from 'date-fns'
import { AlertCircle, CalendarClock, CheckCircle2, Circle, Clock4, Eye } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn, isOverdue } from '@/lib/utils'
import type { TaskPriority, TaskStatus } from '@/types/pms'

export const STATUS_META: Record<
  TaskStatus,
  { label: string; color: string; bg: string; icon: typeof Circle }
> = {
  todo: {
    label: 'To Do',
    color: '#64748B',
    bg: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
    icon: Circle,
  },
  in_progress: {
    label: 'In Progress',
    color: '#0EA5E9',
    bg: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
    icon: Clock4,
  },
  in_review: {
    label: 'In Review',
    color: '#8B5CF6',
    bg: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
    icon: Eye,
  },
  done: {
    label: 'Done',
    color: '#19A89D',
    bg: 'bg-[#19A89D]/14 text-[#138E84] dark:text-[#4ED2C7]',
    icon: CheckCircle2,
  },
}

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; color: string; bg: string }
> = {
  low: {
    label: 'Low',
    color: '#64748B',
    bg: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
  },
  medium: {
    label: 'Medium',
    color: '#0EA5E9',
    bg: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
  },
  high: {
    label: 'High',
    color: '#F59E0B',
    bg: 'bg-amber-500/14 text-amber-700 dark:text-amber-400',
  },
  urgent: {
    label: 'Urgent',
    color: '#F1582E',
    bg: 'bg-[#F1582E]/14 text-[#D9461E] dark:text-[#FF7E59]',
  },
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const meta = STATUS_META[status]
  const Icon = meta.icon
  return (
    <Badge className={cn('border-transparent font-medium', meta.bg)}>
      <Icon className="h-3 w-3" />
      {meta.label}
    </Badge>
  )
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const meta = PRIORITY_META[priority]
  return (
    <Badge className={cn('border-transparent font-medium', meta.bg)}>
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.color }}
      />
      {meta.label}
    </Badge>
  )
}

export function DueDateBadge({
  dueAt,
  status,
  className,
}: {
  dueAt: string | null
  status: TaskStatus
  className?: string
}) {
  if (!dueAt) {
    return (
      <span className={cn('text-xs text-muted-foreground', className)}>No due date</span>
    )
  }

  const d = new Date(dueAt)
  const overdue = isOverdue(dueAt, status)
  let label = format(d, 'MMM d')
  if (isToday(d)) label = `Today ${format(d, 'h:mm a')}`
  else if (isTomorrow(d)) label = `Tomorrow`

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
        overdue
          ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
          : 'bg-muted/80 text-muted-foreground',
        className,
      )}
    >
      {overdue ? (
        <AlertCircle className="h-3 w-3" />
      ) : (
        <CalendarClock className="h-3 w-3" />
      )}
      {label}
    </span>
  )
}
