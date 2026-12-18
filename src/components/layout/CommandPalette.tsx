import * as React from 'react'
import { Command } from 'cmdk'
import { useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import {
  BarChart3,
  Building2,
  CheckSquare,
  Kanban,
  LayoutDashboard,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
  Tag,
  Users,
} from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { useTasks } from '@/modules/tasks/queries'
import { useUsers } from '@/modules/users/queries'
import { useAuth } from '@/modules/auth/AuthContext'
import {
  canAccessAdminModules,
  canAccessReports,
  canAccessUsers,
  canCreateTask,
} from '@/lib/permissions'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { StatusBadge } from '@/modules/tasks/components/TaskBadges'
import { toast } from 'sonner'

export function CommandPalette() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { profile } = useAuth()
  const {
    commandOpen,
    setCommandOpen,
    openTaskDrawer,
    openCreateTask,
    theme,
    toggleTheme,
  } = useUIStore()

  const { data: tasks = [] } = useTasks()
  const { data: users = [] } = useUsers()

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen(!commandOpen)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [commandOpen, setCommandOpen])

  const go = (to: string) => {
    setCommandOpen(false)
    void navigate({ to })
  }

  return (
    <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogContent className="max-w-xl p-0 overflow-hidden gap-0">
        <Command className="bg-popover text-popover-foreground">
          <div className="flex items-center border-b border-border px-3.5">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <Command.Input
              placeholder="Jump to a task, teammate, page, or command..."
              className="flex h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          <Command.List className="max-h-96 overflow-y-auto p-2 space-y-1">
            <Command.Empty className="py-8 text-center text-xs text-muted-foreground">
              No matching tasks, users, or actions.
            </Command.Empty>

            <Command.Group heading="Quick Actions" className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
              {canCreateTask(profile) && (
                <Command.Item
                  onSelect={() => {
                    setCommandOpen(false)
                    openCreateTask('todo')
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
                >
                  <Plus className="h-4 w-4 text-[#F1582E]" />
                  <span>New Task</span>
                  <kbd className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px]">N</kbd>
                </Command.Item>
              )}

              <Command.Item
                onSelect={() => {
                  setCommandOpen(false)
                  void qc.invalidateQueries()
                  toast.success('Refreshing all workspace modules')
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
              >
                <RefreshCw className="h-4 w-4 text-[#19A89D]" />
                <span>Refresh All Data</span>
              </Command.Item>

              <Command.Item
                onSelect={() => {
                  toggleTheme()
                  setCommandOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-500" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-500" />
                )}
                <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Navigation" className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
              <Command.Item
                onSelect={() => go('/dashboard')}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Dashboard</span>
                <kbd className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px]">G D</kbd>
              </Command.Item>
              <Command.Item
                onSelect={() => go('/tasks')}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
              >
                <CheckSquare className="h-4 w-4" />
                <span>Tasks</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go('/board')}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
              >
                <Kanban className="h-4 w-4" />
                <span>Kanban Board</span>
              </Command.Item>
              {canAccessUsers(profile) && (
                <Command.Item
                  onSelect={() => go('/users')}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
                >
                  <Users className="h-4 w-4" />
                  <span>Team & Users</span>
                </Command.Item>
              )}
              {canAccessAdminModules(profile) && (
                <>
                  <Command.Item
                    onSelect={() => go('/departments')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
                  >
                    <Building2 className="h-4 w-4" />
                    <span>Departments</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => go('/categories')}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
                  >
                    <Tag className="h-4 w-4" />
                    <span>Categories</span>
                  </Command.Item>
                </>
              )}
              {canAccessReports(profile) && (
                <Command.Item
                  onSelect={() => go('/reports')}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
                >
                  <BarChart3 className="h-4 w-4" />
                  <span>Time & Performance Reports</span>
                </Command.Item>
              )}
            </Command.Group>

            {tasks.length > 0 && (
              <Command.Group heading="Tasks" className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                {tasks.slice(0, 15).map((task) => (
                  <Command.Item
                    key={task.id}
                    value={`${task.title} ${task.category?.name ?? ''} ${task.department?.name ?? ''}`}
                    onSelect={() => {
                      setCommandOpen(false)
                      openTaskDrawer(task.id)
                    }}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
                  >
                    <span className="truncate font-medium">{task.title}</span>
                    <StatusBadge status={task.status} />
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {canAccessUsers(profile) && users.length > 0 && (
              <Command.Group heading="Team Members" className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                {users.slice(0, 10).map((u) => (
                  <Command.Item
                    key={u.id}
                    value={`${u.full_name} ${u.email} ${u.role}`}
                    onSelect={() => {
                      setCommandOpen(false)
                      void navigate({ to: '/users/$userId', params: { userId: u.id } })
                    }}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm aria-selected:bg-muted"
                  >
                    <span className="truncate font-medium">{u.full_name}</span>
                    <span className="text-xs uppercase text-muted-foreground">{u.role}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
