import * as React from 'react'
import { Calendar, Kanban, LayoutList, Plus, Search, X } from 'lucide-react'
import { isThisWeek, isToday } from 'date-fns'
import { useAuth } from '@/modules/auth/AuthContext'
import { useTasks, taskKeys } from '@/modules/tasks/queries'
import { useDepartments } from '@/modules/departments/queries'
import { useCategories } from '@/modules/categories/queries'
import { useUsers } from '@/modules/users/queries'
import { canCreateTask } from '@/lib/permissions'
import { isOverdue } from '@/lib/utils'
import { useUIStore } from '@/stores/uiStore'
import type { Profile, TaskPriority, TaskStatus } from '@/types/pms'
import { PageTransition } from '@/components/motion/MotionPrimitives'
import { ModuleRefreshButton } from '@/components/layout/ModuleRefreshButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton, Tabs, TabsList, TabsTrigger } from '@/components/ui/primitives'
import { TaskTable } from './components/TaskTable'
import { TaskKanbanBoard } from './components/TaskKanbanBoard'
import { TaskCalendarView } from './components/TaskCalendarView'

export interface TasksSearchFilters {
  q?: string
  status?: TaskStatus | 'all'
  priority?: TaskPriority | 'all'
  departmentId?: string
  categoryId?: string
  scope?: 'all' | 'today' | 'week' | 'overdue' | 'done'
  view?: 'list' | 'board' | 'calendar'
}

interface TasksPageProps {
  defaultView?: 'list' | 'board' | 'calendar'
  filters: TasksSearchFilters
  onFiltersChange: (next: TasksSearchFilters) => void
}

export function TasksPage({
  defaultView = 'list',
  filters,
  onFiltersChange,
}: TasksPageProps) {
  const { profile } = useAuth()
  const openCreateTask = useUIStore((s) => s.openCreateTask)
  const searchRef = React.useRef<HTMLInputElement>(null)

  const { data: tasks = [], isLoading } = useTasks()
  const { data: departments = [] } = useDepartments()
  const { data: categories = [] } = useCategories()
  const { data: users = [] } = useUsers()

  const activeView = filters.view ?? defaultView

  // `/` focuses search input
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const usersMap = React.useMemo(() => {
    const map = new Map<string, Profile>()
    for (const u of users) map.set(u.id, u)
    if (profile) map.set(profile.id, profile)
    return map
  }, [users, profile])

  const filteredTasks = React.useMemo(() => {
    const q = (filters.q ?? '').trim().toLowerCase()
    const scope = filters.scope ?? 'all'

    return tasks.filter((t) => {
      if (q) {
        const hay = `${t.title} ${t.description} ${t.category?.name ?? ''} ${t.department?.name ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (filters.status && filters.status !== 'all' && t.status !== filters.status) {
        return false
      }
      if (filters.priority && filters.priority !== 'all' && t.priority !== filters.priority) {
        return false
      }
      if (
        filters.departmentId &&
        filters.departmentId !== 'all' &&
        t.department_id !== filters.departmentId
      ) {
        return false
      }
      if (
        filters.categoryId &&
        filters.categoryId !== 'all' &&
        t.category_id !== filters.categoryId
      ) {
        return false
      }

      if (scope === 'today') {
        if (!t.due_at || !isToday(new Date(t.due_at))) return false
      } else if (scope === 'week') {
        if (!t.due_at || !isThisWeek(new Date(t.due_at), { weekStartsOn: 1 })) return false
      } else if (scope === 'overdue') {
        if (!isOverdue(t.due_at, t.status)) return false
      } else if (scope === 'done') {
        if (t.status !== 'done') return false
      }

      return true
    })
  }, [tasks, filters])

  const hasFilters = Boolean(
    filters.q ||
      (filters.status && filters.status !== 'all') ||
      (filters.priority && filters.priority !== 'all') ||
      (filters.departmentId && filters.departmentId !== 'all') ||
      (filters.categoryId && filters.categoryId !== 'all') ||
      (filters.scope && filters.scope !== 'all'),
  )

  return (
    <PageTransition className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            {profile?.role === 'junior' ? 'My Tasks' : activeView === 'board' ? 'Kanban Board' : 'Tasks'}
          </h1>
          <p className="text-xs text-muted-foreground">
            {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'} visible
            {profile?.role === 'junior' ? ' assigned to you' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ModuleRefreshButton queryKeys={[taskKeys.all]} />
          <Tabs
            value={activeView}
            onValueChange={(v) =>
              onFiltersChange({ ...filters, view: v as 'list' | 'board' | 'calendar' })
            }
          >
            <TabsList>
              <TabsTrigger value="list" className="gap-1.5">
                <LayoutList className="h-3.5 w-3.5" />
                List
              </TabsTrigger>
              <TabsTrigger value="board" className="gap-1.5">
                <Kanban className="h-3.5 w-3.5" />
                Board
              </TabsTrigger>
              <TabsTrigger value="calendar" className="gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Calendar
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {canCreateTask(profile) && (
            <Button type="button" onClick={() => openCreateTask('todo')}>
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          )}
        </div>
      </div>

      {/* Quick Scope Pills (Great for Juniors & Focus) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'today', label: 'Today' },
            { key: 'week', label: 'This Week' },
            { key: 'overdue', label: 'Overdue' },
            { key: 'done', label: 'Done' },
          ] as const
        ).map((tab) => {
          const active = (filters.scope ?? 'all') === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onFiltersChange({ ...filters, scope: tab.key })}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-[#F1582E] text-white shadow-xs'
                  : 'bg-card border border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* URL-Persisted Search & Select Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-border/80 bg-card/80 p-3">
        <div className="relative min-w-[210px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            ref={searchRef}
            placeholder="Search tasks... (Shortcut: /)"
            value={filters.q ?? ''}
            onChange={(e) => onFiltersChange({ ...filters, q: e.target.value || undefined })}
            className="pl-9"
          />
        </div>

        <Select
          value={filters.status ?? 'all'}
          onValueChange={(v) =>
            onFiltersChange({ ...filters, status: v as TaskStatus | 'all' })
          }
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="todo">To Do</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="in_review">In Review</SelectItem>
            <SelectItem value="done">Done</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filters.priority ?? 'all'}
          onValueChange={(v) =>
            onFiltersChange({ ...filters, priority: v as TaskPriority | 'all' })
          }
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            <SelectItem value="urgent">Urgent</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filters.categoryId ?? 'all'}
          onValueChange={(v) =>
            onFiltersChange({ ...filters, categoryId: v === 'all' ? undefined : v })
          }
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {profile?.role === 'admin' && (
          <Select
            value={filters.departmentId ?? 'all'}
            onValueChange={(v) =>
              onFiltersChange({ ...filters, departmentId: v === 'all' ? undefined : v })
            }
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onFiltersChange({ view: activeView })}
          >
            <X className="h-3.5 w-3.5" />
            Reset
          </Button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : activeView === 'board' ? (
        <TaskKanbanBoard tasks={filteredTasks} usersMap={usersMap} />
      ) : activeView === 'calendar' ? (
        <TaskCalendarView tasks={filteredTasks} />
      ) : (
        <TaskTable tasks={filteredTasks} usersMap={usersMap} />
      )}
    </PageTransition>
  )
}
