import * as React from 'react'
import { Activity } from 'react'
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'motion/react'
import {
  BarChart3,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  Tag,
  Users,
} from 'lucide-react'
import { useAuth } from '@/modules/auth/AuthContext'
import { useUIStore } from '@/stores/uiStore'
import {
  canAccessAdminModules,
  canAccessReports,
  canAccessUsers,
  canCreateTask,
  ROLE_LABELS,
} from '@/lib/permissions'
import { fetchTasks } from '@/modules/tasks/api'
import { taskKeys } from '@/modules/tasks/queries'
import { fetchProfiles, fetchUserStats } from '@/modules/users/api'
import { userKeys } from '@/modules/users/queries'
import { fetchDepartments, fetchDepartmentStats } from '@/modules/departments/api'
import { departmentKeys } from '@/modules/departments/queries'
import { fetchCategories } from '@/modules/categories/api'
import { categoryKeys } from '@/modules/categories/queries'
import { fetchTimeLogs } from '@/modules/time/api'
import { timeKeys } from '@/modules/time/queries'
import { BrandLogo } from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/ui/avatar'
import { GlobalTimerPill } from '@/modules/time/GlobalTimerPill'
import { NotificationBell } from '@/modules/notifications/NotificationBell'
import type { TasksSearchFilters } from '@/modules/tasks/TasksPage'
import { Skeleton } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'

// Route-level code splitting: each keep-alive module is its own chunk (Recharts, dnd-kit,
// TanStack Table only download when their module is first opened or hovered).
const loadDashboard = () => import('@/modules/dashboard/DashboardPage')
const loadTasks = () => import('@/modules/tasks/TasksPage')
const loadUsers = () => import('@/modules/users/UsersPage')
const loadReports = () => import('@/modules/reports/ReportsPage')
const DashboardPage = React.lazy(() => loadDashboard().then((m) => ({ default: m.DashboardPage })))
const TasksPage = React.lazy(() => loadTasks().then((m) => ({ default: m.TasksPage })))
const UsersPage = React.lazy(() => loadUsers().then((m) => ({ default: m.UsersPage })))
const ReportsPage = React.lazy(() => loadReports().then((m) => ({ default: m.ReportsPage })))
const CommandPalette = React.lazy(() =>
  import('./CommandPalette').then((m) => ({ default: m.CommandPalette })),
)
const CreateTaskDialog = React.lazy(() =>
  import('@/modules/tasks/components/CreateTaskDialog').then((m) => ({ default: m.CreateTaskDialog })),
)
const TaskDetailDrawer = React.lazy(() =>
  import('@/modules/tasks/components/TaskDetailDrawer').then((m) => ({ default: m.TaskDetailDrawer })),
)

const moduleLoaders: Record<string, () => Promise<unknown>> = {
  '/dashboard': loadDashboard,
  '/tasks': loadTasks,
  '/board': loadTasks,
  '/users': loadUsers,
  '/reports': loadReports,
}

function ModuleSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </div>
  )
}

type KeepAliveModule = 'dashboard' | 'tasks' | 'board' | 'users' | 'reports'

export function AppShell() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const prefersReduced = useReducedMotion()
  const { profile, signOut } = useAuth()
  const {
    theme,
    toggleTheme,
    sidebarCollapsed,
    toggleSidebar,
    setCommandOpen,
    openCreateTask,
  } = useUIStore()

  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const search = useRouterState({
    select: (s) => s.location.search as TasksSearchFilters,
  })

  const [tasksFilters, setTasksFilters] = React.useState<TasksSearchFilters>({})
  const [boardFilters, setBoardFilters] = React.useState<TasksSearchFilters>({
    view: 'board',
  })

  React.useEffect(() => {
    if (pathname === '/tasks') {
      setTasksFilters(search)
    } else if (pathname === '/board') {
      setBoardFilters({ ...search, view: search.view ?? 'board' })
    }
  }, [pathname, search])

  const [mobileNavOpen, setMobileNavOpen] = React.useState(false)

  // Track visited keep-alive modules so they stay mounted via React 19 <Activity>
  const activeKeepAlive: KeepAliveModule | null = React.useMemo(() => {
    if (pathname === '/dashboard') return 'dashboard'
    if (pathname === '/tasks') return 'tasks'
    if (pathname === '/board') return 'board'
    if (pathname === '/users') return 'users'
    if (pathname === '/reports') return 'reports'
    return null
  }, [pathname])

  const [mountedModules, setMountedModules] = React.useState<Set<KeepAliveModule>>(
    () => new Set(activeKeepAlive ? [activeKeepAlive] : ['dashboard']),
  )

  React.useEffect(() => {
    if (!activeKeepAlive) return
    setMountedModules((prev) => {
      if (prev.has(activeKeepAlive)) return prev
      const next = new Set(prev)
      next.add(activeKeepAlive)
      return next
    })
  }, [activeKeepAlive])

  // Global keyboard shortcuts: N (New Task), G+D (Dashboard)
  const gPressedRef = React.useRef(false)
  React.useEffect(() => {
    let timer: number | undefined
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      const editable = (e.target as HTMLElement | null)?.isContentEditable
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || editable) return

      const key = e.key.toLowerCase()
      if (key === 'g') {
        gPressedRef.current = true
        window.clearTimeout(timer)
        timer = window.setTimeout(() => {
          gPressedRef.current = false
        }, 800)
        return
      }
      if (gPressedRef.current && key === 'd') {
        e.preventDefault()
        gPressedRef.current = false
        void navigate({ to: '/dashboard' })
        return
      }
      if (key === 'n' && canCreateTask(profile)) {
        e.preventDefault()
        openCreateTask('todo')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [navigate, openCreateTask, profile])

  const prefetchRouteData = React.useCallback(
    (to: string) => {
      void moduleLoaders[to]?.()
      if (to === '/dashboard') {
        void qc.prefetchQuery({ queryKey: taskKeys.list(), queryFn: fetchTasks })
        void qc.prefetchQuery({
          queryKey: departmentKeys.stats(),
          queryFn: fetchDepartmentStats,
        })
        void qc.prefetchQuery({ queryKey: userKeys.stats(), queryFn: fetchUserStats })
      } else if (to === '/tasks' || to === '/board') {
        void qc.prefetchQuery({ queryKey: taskKeys.list(), queryFn: fetchTasks })
      } else if (to === '/users') {
        void qc.prefetchQuery({ queryKey: userKeys.list(), queryFn: fetchProfiles })
        void qc.prefetchQuery({ queryKey: userKeys.stats(), queryFn: fetchUserStats })
      } else if (to === '/departments') {
        void qc.prefetchQuery({
          queryKey: departmentKeys.list(),
          queryFn: fetchDepartments,
        })
      } else if (to === '/categories') {
        void qc.prefetchQuery({
          queryKey: categoryKeys.list(),
          queryFn: fetchCategories,
        })
      } else if (to === '/reports') {
        void qc.prefetchQuery({
          queryKey: timeKeys.logs({}),
          queryFn: () => fetchTimeLogs({}),
        })
      }
    },
    [qc],
  )

  const navItems = React.useMemo(() => {
    const items: Array<{
      to: string
      label: string
      icon: typeof LayoutDashboard
      show: boolean
    }> = [
      {
        to: '/dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        show: true,
      },
      {
        to: '/tasks',
        label: profile?.role === 'junior' ? 'My Tasks' : 'Tasks',
        icon: CheckSquare,
        show: true,
      },
      {
        to: '/board',
        label: 'Board',
        icon: Kanban,
        show: true,
      },
      {
        to: '/users',
        label: profile?.role === 'admin' ? 'Users' : 'Team',
        icon: Users,
        show: canAccessUsers(profile),
      },
      {
        to: '/departments',
        label: 'Departments',
        icon: Building2,
        show: canAccessAdminModules(profile),
      },
      {
        to: '/categories',
        label: 'Categories',
        icon: Tag,
        show: canAccessAdminModules(profile),
      },
      {
        to: '/reports',
        label: 'Reports',
        icon: BarChart3,
        show: canAccessReports(profile),
      },
    ]
    return items.filter((i) => i.show)
  }, [profile])

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1 pt-1">
          <BrandLogo compact={collapsed} />
          <button
            type="button"
            onClick={toggleSidebar}
            className="hidden h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground lg:flex cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.to ||
              (item.to === '/users' && pathname.startsWith('/users/'))
            const Icon = item.icon

            return (
              <Link
                key={item.to}
                to={item.to}
                onMouseEnter={() => prefetchRouteData(item.to)}
                onClick={() => setMobileNavOpen(false)}
                className={cn(
                  'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  collapsed && 'justify-center px-2',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId={prefersReduced ? undefined : 'sidebar-active-pill'}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#F1582E]/14 to-[#19A89D]/14 border border-[#F1582E]/25"
                  />
                )}
                <Icon
                  className={cn(
                    'relative z-10 h-4 w-4 shrink-0',
                    isActive && 'text-[#F1582E]',
                  )}
                />
                {!collapsed && <span className="relative z-10">{item.label}</span>}
              </Link>
            )
          })}
        </nav>
      </div>

      {/* User Card */}
      {profile && (
        <div className="space-y-2 border-t border-border/80 pt-3">
          <div
            className={cn(
              'flex items-center gap-2.5 rounded-xl bg-muted/40 p-2',
              collapsed && 'justify-center',
            )}
          >
            <UserAvatar
              name={profile.full_name}
              src={profile.avatar_url}
              className="h-8 w-8 shrink-0"
            />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{profile.full_name}</p>
                <p className="truncate text-[10px] text-muted-foreground">
                  {ROLE_LABELS[profile.role]}
                </p>
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void signOut()}
            className={cn('w-full justify-start text-muted-foreground', collapsed && 'justify-center px-0')}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
            {!collapsed && <span>Sign out</span>}
          </Button>
        </div>
      )}
    </div>
  )

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border/80 bg-card/80 transition-[width] duration-200 lg:block',
          sidebarCollapsed ? 'w-[74px]' : 'w-60',
        )}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-border bg-card">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Glass-Blur Header */}
        <header className="glass-header sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border/80 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex h-9 w-48 items-center gap-2 rounded-xl border border-border bg-background/70 px-3 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground sm:w-72 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="truncate">Search tasks, team, actions...</span>
              <kbd className="ml-auto hidden rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium sm:inline">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <GlobalTimerPill />

            {canCreateTask(profile) && (
              <Button
                type="button"
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => openCreateTask('todo')}
              >
                <Plus className="h-4 w-4" />
                New Task
              </Button>
            )}

            <NotificationBell />

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              className="rounded-xl"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
          </div>
        </header>

        {/* Keep-Alive Module Viewport + Non-Keep-Alive Subroutes */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {mountedModules.has('dashboard') && (
            <Activity mode={activeKeepAlive === 'dashboard' ? 'visible' : 'hidden'}>
              <React.Suspense fallback={<ModuleSkeleton />}>
              <div>
                <DashboardPage />
              </div>
              </React.Suspense>
            </Activity>
          )}

          {mountedModules.has('tasks') && (
            <Activity mode={activeKeepAlive === 'tasks' ? 'visible' : 'hidden'}>
              <React.Suspense fallback={<ModuleSkeleton />}>
              <div>
                <TasksPage
                  defaultView="list"
                  filters={tasksFilters}
                  onFiltersChange={(next) => {
                    setTasksFilters(next)
                    void navigate({ to: '/tasks', search: next, replace: true })
                  }}
                />
              </div>
              </React.Suspense>
            </Activity>
          )}

          {mountedModules.has('board') && (
            <Activity mode={activeKeepAlive === 'board' ? 'visible' : 'hidden'}>
              <React.Suspense fallback={<ModuleSkeleton />}>
              <div>
                <TasksPage
                  defaultView="board"
                  filters={boardFilters}
                  onFiltersChange={(next) => {
                    setBoardFilters(next)
                    void navigate({ to: '/board', search: next, replace: true })
                  }}
                />
              </div>
              </React.Suspense>
            </Activity>
          )}

          {mountedModules.has('users') && canAccessUsers(profile) && (
            <Activity mode={activeKeepAlive === 'users' ? 'visible' : 'hidden'}>
              <React.Suspense fallback={<ModuleSkeleton />}>
              <div>
                <UsersPage />
              </div>
              </React.Suspense>
            </Activity>
          )}

          {mountedModules.has('reports') && canAccessReports(profile) && (
            <Activity mode={activeKeepAlive === 'reports' ? 'visible' : 'hidden'}>
              <React.Suspense fallback={<ModuleSkeleton />}>
              <div>
                <ReportsPage />
              </div>
              </React.Suspense>
            </Activity>
          )}

          {/* Non-keep-alive routes (departments, categories, user detail) */}
          {activeKeepAlive === null && <Outlet />}
        </main>
      </div>

      {/* Global Overlays */}
      <React.Suspense fallback={null}>
        <CommandPalette />
        <CreateTaskDialog />
        <TaskDetailDrawer />
      </React.Suspense>
    </div>
  )
}
