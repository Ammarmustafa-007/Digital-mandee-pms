import * as React from 'react'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpDown, CheckSquare, Play, Square } from 'lucide-react'
import type { Profile, Task } from '@/types/pms'
import { useUIStore } from '@/stores/uiStore'
import { useTimerStore } from '@/stores/timerStore'
import { useAuth } from '@/modules/auth/AuthContext'
import { useStartTimer, useStopTimer } from '@/modules/time/queries'
import { fetchTaskActivity, fetchTaskComments, fetchTaskPeople } from '@/modules/tasks/api'
import { taskKeys } from '@/modules/tasks/queries'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/ui/avatar'
import { DueDateBadge, PriorityBadge, StatusBadge } from './TaskBadges'
import { cn, formatMinutes } from '@/lib/utils'

const columnHelper = createColumnHelper<Task>()

interface TaskTableProps {
  tasks: Task[]
  usersMap: Map<string, Profile>
}

export function TaskTable({ tasks, usersMap }: TaskTableProps) {
  const qc = useQueryClient()
  const { profile } = useAuth()
  const openTaskDrawer = useUIStore((s) => s.openTaskDrawer)
  const { activeTimer } = useTimerStore()
  const startTimer = useStartTimer()
  const stopTimer = useStopTimer()

  const [sorting, setSorting] = React.useState<SortingState>([])
  const scrollContainerRef = React.useRef<HTMLDivElement>(null)

  const prefetchTask = React.useCallback(
    (taskId: string) => {
      void qc.prefetchQuery({
        queryKey: taskKeys.people(taskId),
        queryFn: () => fetchTaskPeople(taskId),
      })
      void qc.prefetchQuery({
        queryKey: taskKeys.comments(taskId),
        queryFn: () => fetchTaskComments(taskId),
      })
      void qc.prefetchQuery({
        queryKey: taskKeys.activity(taskId),
        queryFn: () => fetchTaskActivity(taskId),
      })
    },
    [qc],
  )

  const columns = React.useMemo(
    () => [
      columnHelper.accessor('title', {
        header: 'Task',
        cell: (info) => {
          const task = info.row.original
          const checklist = task.checklist_items ?? []
          const doneCount = checklist.filter((i) => i.is_done).length
          return (
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{task.title}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {task.category && (
                  <span
                    className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: `${task.category.color}18`,
                      color: task.category.color,
                    }}
                  >
                    {task.category.name}
                  </span>
                )}
                {checklist.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground tabular-nums">
                    <CheckSquare className="h-3 w-3" />
                    {doneCount}/{checklist.length}
                  </span>
                )}
                {task.estimated_minutes ? (
                  <span className="text-[10px] text-muted-foreground tabular-nums">
                    Est. {formatMinutes(task.estimated_minutes)}
                  </span>
                ) : null}
              </div>
            </div>
          )
        },
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: (info) => <StatusBadge status={info.getValue()} />,
      }),
      columnHelper.accessor('priority', {
        header: 'Priority',
        cell: (info) => <PriorityBadge priority={info.getValue()} />,
      }),
      columnHelper.display({
        id: 'department',
        header: 'Department',
        cell: (info) => {
          const dept = info.row.original.department
          if (!dept) return <span className="text-xs text-muted-foreground">—</span>
          return (
            <Badge variant="outline" className="text-[11px]">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: dept.color }}
              />
              {dept.name}
            </Badge>
          )
        },
      }),
      columnHelper.display({
        id: 'assignees',
        header: 'Assignees',
        cell: (info) => {
          const assignees = info.row.original.assignees ?? []
          if (assignees.length === 0) {
            const owner = usersMap.get(info.row.original.owner_id)
            return owner ? (
              <div className="flex items-center gap-1.5">
                <UserAvatar name={owner.full_name} src={owner.avatar_url} className="h-6 w-6" />
                <span className="truncate text-xs text-muted-foreground">{owner.full_name}</span>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">Unassigned</span>
            )
          }
          return (
            <div className="flex -space-x-2">
              {assignees.slice(0, 4).map((a) => {
                const person = usersMap.get(a.user_id)
                return (
                  <UserAvatar
                    key={a.user_id}
                    name={person?.full_name ?? 'Member'}
                    src={person?.avatar_url}
                    className="h-6 w-6"
                  />
                )
              })}
              {assignees.length > 4 && (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-semibold ring-2 ring-background">
                  +{assignees.length - 4}
                </span>
              )}
            </div>
          )
        },
      }),
      columnHelper.accessor('due_at', {
        header: 'Due',
        cell: (info) => (
          <DueDateBadge dueAt={info.getValue()} status={info.row.original.status} />
        ),
      }),
      columnHelper.display({
        id: 'timer',
        header: '',
        cell: (info) => {
          const task = info.row.original
          const isRunning = activeTimer?.task_id === task.id
          if (!profile) return null
          return (
            <Button
              type="button"
              size="icon-sm"
              variant={isRunning ? 'destructive' : 'ghost'}
              onClick={(e) => {
                e.stopPropagation()
                if (isRunning && activeTimer) {
                  stopTimer.mutate({ timeLogId: activeTimer.id })
                } else {
                  startTimer.mutate({
                    taskId: task.id,
                    taskTitle: task.title,
                    userId: profile.id,
                  })
                }
              }}
              title={isRunning ? 'Stop timer' : 'Start timer'}
            >
              {isRunning ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </Button>
          )
        },
      }),
    ],
    [activeTimer, profile, startTimer, stopTimer, usersMap],
  )

  const table = useReactTable({
    data: tasks,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const { rows } = table.getRowModel()

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 68,
    overscan: 8,
  })

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center">
        <p className="font-display text-sm font-semibold text-foreground">No tasks match these filters</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Try clearing a filter or create a new task to get started.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      {/* Header */}
      <div className="grid grid-cols-[2.4fr_1fr_0.9fr_1.1fr_1.1fr_1fr_44px] items-center gap-3 border-b border-border bg-muted/40 px-4 py-2.5 text-xs font-semibold text-muted-foreground">
        {table.getHeaderGroups().map((hg) =>
          hg.headers.map((header) => (
            <div key={header.id} className="truncate">
              {header.isPlaceholder ? null : header.column.getCanSort() ? (
                <button
                  type="button"
                  onClick={header.column.getToggleSortingHandler()}
                  className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                >
                  {flexRender(header.column.columnDef.header, header.getContext())}
                  <ArrowUpDown className="h-3 w-3 opacity-60" />
                </button>
              ) : (
                flexRender(header.column.columnDef.header, header.getContext())
              )}
            </div>
          )),
        )}
      </div>

      {/* Virtualized Rows */}
      <div ref={scrollContainerRef} className="max-h-[62vh] overflow-y-auto">
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const row = rows[virtualRow.index]
            const task = row.original
            return (
              <div
                key={row.id}
                onMouseEnter={() => prefetchTask(task.id)}
                onClick={() => openTaskDrawer(task.id)}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className={cn(
                  'grid grid-cols-[2.4fr_1fr_0.9fr_1.1fr_1.1fr_1fr_44px] items-center gap-3 border-b border-border/60 px-4 transition-colors hover:bg-muted/45 cursor-pointer',
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <div key={cell.id} className="min-w-0 truncate">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
