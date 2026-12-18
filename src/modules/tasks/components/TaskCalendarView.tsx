import * as React from 'react'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Task } from '@/types/pms'
import { useUIStore } from '@/stores/uiStore'
import { Button } from '@/components/ui/button'
import { STATUS_META } from './TaskBadges'
import { cn } from '@/lib/utils'

export function TaskCalendarView({ tasks }: { tasks: Task[] }) {
  const openTaskDrawer = useUIStore((s) => s.openTaskDrawer)
  const [cursorMonth, setCursorMonth] = React.useState(() => new Date())

  const days = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorMonth), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(cursorMonth), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [cursorMonth])

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h3 className="font-display text-base font-semibold">
          {format(cursorMonth, 'MMMM yyyy')}
        </h3>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setCursorMonth((m) => subMonths(m, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursorMonth(new Date())}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setCursorMonth((m) => addMonths(m, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-[11px] font-semibold uppercase text-muted-foreground">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-border/60">
        {days.map((day) => {
          const dayTasks = tasks.filter(
            (t) => t.due_at && isSameDay(new Date(t.due_at), day),
          )
          const inMonth = isSameMonth(day, cursorMonth)
          const today = isToday(day)

          return (
            <div
              key={day.toISOString()}
              className={cn(
                'min-h-[110px] p-2 space-y-1',
                !inMonth && 'bg-muted/25 text-muted-foreground/60',
              )}
            >
              <div className="flex justify-end">
                <span
                  className={cn(
                    'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums',
                    today && 'bg-[#F1582E] font-bold text-white',
                  )}
                >
                  {format(day, 'd')}
                </span>
              </div>
              <div className="space-y-1">
                {dayTasks.slice(0, 3).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openTaskDrawer(t.id)}
                    className="flex w-full items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[11px] font-medium transition-colors hover:bg-muted cursor-pointer"
                    style={{
                      backgroundColor: `${t.category?.color ?? STATUS_META[t.status].color}16`,
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          t.category?.color ?? STATUS_META[t.status].color,
                      }}
                    />
                    <span className="truncate">{t.title}</span>
                  </button>
                ))}
                {dayTasks.length > 3 && (
                  <p className="px-1 text-[10px] text-muted-foreground">
                    +{dayTasks.length - 3} more
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
