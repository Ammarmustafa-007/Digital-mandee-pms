import * as React from 'react'
import { Link } from '@tanstack/react-router'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table'
import { ArrowUpDown, KeyRound, Pencil, Plus, Search } from 'lucide-react'
import { useAuth } from '@/modules/auth/AuthContext'
import { useDepartments } from '@/modules/departments/queries'
import {
  useAdminResetPassword,
  useAdminUpdateUser,
  userKeys,
  useUsers,
  useUserStats,
} from './queries'
import { getDepartmentIds, ROLE_COLORS, ROLE_LABELS } from '@/lib/permissions'
import { DepartmentBadges } from '@/modules/departments/components/DepartmentBadges'
import { formatMinutes } from '@/lib/utils'
import type { Profile } from '@/types/pms'
import { PageTransition } from '@/components/motion/MotionPrimitives'
import { ModuleRefreshButton } from '@/components/layout/ModuleRefreshButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UserAvatar } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label, Skeleton, Switch } from '@/components/ui/primitives'
import { CreateUserDrawer } from './CreateUserDrawer'

const colHelper = createColumnHelper<Profile>()

export function UsersPage() {
  const { profile } = useAuth()
  const { data: users = [], isLoading } = useUsers()
  const { data: userStats = [] } = useUserStats()
  const { data: departments = [] } = useDepartments()
  const updateUser = useAdminUpdateUser()
  const resetPassword = useAdminResetPassword()

  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [editTarget, setEditTarget] = React.useState<Profile | null>(null)
  const [search, setSearch] = React.useState('')
  const [roleFilter, setRoleFilter] = React.useState<string>('all')
  const [deptFilter, setDeptFilter] = React.useState<string>('all')
  const [sorting, setSorting] = React.useState<SortingState>([])

  const [resetTarget, setResetTarget] = React.useState<Profile | null>(null)
  const [newPassword, setNewPassword] = React.useState('')

  const isAdmin = profile?.role === 'admin'
  const deptMap = React.useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments],
  )
  const statsMap = React.useMemo(
    () => new Map(userStats.map((s) => [s.user_id, s])),
    [userStats],
  )

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (q && !`${u.full_name} ${u.email}`.toLowerCase().includes(q)) return false
      if (roleFilter !== 'all' && u.role !== roleFilter) return false
      if (deptFilter !== 'all' && !getDepartmentIds(u).includes(deptFilter)) return false
      return true
    })
  }, [users, search, roleFilter, deptFilter])

  const columns = React.useMemo(
    () => [
      colHelper.accessor('full_name', {
        header: 'Member',
        cell: (info) => {
          const u = info.row.original
          return (
            <Link
              to="/users/$userId"
              params={{ userId: u.id }}
              className="flex items-center gap-2.5 group"
            >
              <UserAvatar name={u.full_name} src={u.avatar_url} className="h-8 w-8" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground group-hover:text-primary transition-colors">
                  {u.full_name}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">{u.email}</p>
              </div>
            </Link>
          )
        },
      }),
      colHelper.accessor('role', {
        header: 'Role',
        cell: (info) => {
          const role = info.getValue()
          const color = ROLE_COLORS[role]
          return (
            <Badge style={{ backgroundColor: `${color}1A`, color }}>
              {ROLE_LABELS[role]}
            </Badge>
          )
        },
      }),
      colHelper.display({
        id: 'department',
        header: 'Departments',
        cell: (info) => (
          <DepartmentBadges ids={getDepartmentIds(info.row.original)} deptMap={deptMap} />
        ),
      }),
      colHelper.display({
        id: 'performance',
        header: 'Tasks & Time',
        cell: (info) => {
          const st = statsMap.get(info.row.original.id)
          if (!st) return <span className="text-xs text-muted-foreground">0 tasks</span>
          return (
            <div className="text-xs tabular-nums">
              <span className="font-semibold">{st.completed_tasks}</span>
              <span className="text-muted-foreground">/{st.total_tasks} done · </span>
              <span className="font-medium text-[#19A89D]">
                {formatMinutes(st.total_minutes)}
              </span>
            </div>
          )
        },
      }),
      colHelper.accessor('is_active', {
        header: 'Active',
        cell: (info) => {
          const u = info.row.original
          return isAdmin ? (
            <Switch
              checked={u.is_active}
              disabled={u.id === profile?.id || updateUser.isPending}
              onCheckedChange={(checked) =>
                updateUser.mutate({ user_id: u.id, is_active: checked })
              }
            />
          ) : (
            <Badge variant={u.is_active ? 'secondary' : 'muted'}>
              {u.is_active ? 'Active' : 'Inactive'}
            </Badge>
          )
        },
      }),
      ...(isAdmin
        ? [
            colHelper.display({
              id: 'actions',
              header: '',
              cell: (info) => (
                <div className="flex items-center justify-end gap-0.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditTarget(info.row.original)}
                    title="Edit user"
                    aria-label={`Edit ${info.row.original.full_name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setResetTarget(info.row.original)
                      setNewPassword('')
                    }}
                    title="Reset password"
                    aria-label={`Reset password for ${info.row.original.full_name}`}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ),
            }),
          ]
        : []),
    ],
    [deptMap, isAdmin, profile?.id, statsMap, updateUser],
  )

  const table = useReactTable({
    data: filteredUsers,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetTarget || newPassword.length < 8) return
    await resetPassword.mutateAsync({
      user_id: resetTarget.id,
      password: newPassword,
    })
    setResetTarget(null)
    setNewPassword('')
  }

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            {isAdmin ? 'Users & Access' : 'My Team'}
          </h1>
          <p className="text-xs text-muted-foreground">
            {filteredUsers.length} team members across Digital Mandee hierarchy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ModuleRefreshButton queryKeys={[userKeys.all]} />
          {isAdmin && (
            <Button type="button" onClick={() => setDrawerOpen(true)}>
              <Plus className="h-4 w-4" />
              Create User
            </Button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-border/80 bg-card/80 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="hod">HOD</SelectItem>
            <SelectItem value="tl">Team Lead</SelectItem>
            <SelectItem value="junior">Junior</SelectItem>
          </SelectContent>
        </Select>

        {isAdmin && (
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All departments" />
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
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3">
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border/60">
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-muted/40 transition-colors">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CreateUserDrawer
        open={drawerOpen || Boolean(editTarget)}
        user={editTarget}
        onClose={() => {
          setDrawerOpen(false)
          setEditTarget(null)
        }}
      />

      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Password — {resetTarget?.full_name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-pwd">New Password (min 8 characters)</Label>
              <Input
                id="reset-pwd"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={resetPassword.isPending}>
                {resetPassword.isPending ? 'Updating...' : 'Update Password'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageTransition>
  )
}
