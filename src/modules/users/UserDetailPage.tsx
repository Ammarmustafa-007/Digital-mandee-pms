import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, CheckCircle2, Clock, AlertTriangle } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useUsers, useUserStats, userKeys } from './queries'
import { useTasks } from '@/modules/tasks/queries'
import { useTimeLogs } from '@/modules/time/queries'
import { useDepartments } from '@/modules/departments/queries'
import { useUIStore } from '@/stores/uiStore'
import { getDepartmentIds, ROLE_LABELS } from '@/lib/permissions'
import { DepartmentBadges } from '@/modules/departments/components/DepartmentBadges'
import { formatMinutes } from '@/lib/utils'
import { PageTransition, AnimatedNumber } from '@/components/motion/MotionPrimitives'
import { ModuleRefreshButton } from '@/components/layout/ModuleRefreshButton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/ui/avatar'
import { DueDateBadge, StatusBadge } from '@/modules/tasks/components/TaskBadges'

export function UserDetailPage({ userId }: { userId: string }) {
  const openTaskDrawer = useUIStore((s) => s.openTaskDrawer)
  const { data: users = [] } = useUsers()
  const { data: stats = [] } = useUserStats()
  const { data: tasks = [] } = useTasks()
  const { data: timeLogs = [] } = useTimeLogs({ userId })
  const { data: departments = [] } = useDepartments()

  const user = users.find((u) => u.id === userId)
  const stat = stats.find((s) => s.user_id === userId)
  const deptMap = React.useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments],
  )

  const userTasks = React.useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.owner_id === userId ||
          (t.assignees ?? []).some((a) => a.user_id === userId),
      ),
    [tasks, userId],
  )

  const chartData = React.useMemo(
    () => [
      { name: 'On Time', count: stat?.on_time_tasks ?? 0, fill: '#19A89D' },
      { name: 'Late Done', count: stat?.late_tasks ?? 0, fill: '#F59E0B' },
      { name: 'Overdue', count: stat?.overdue_tasks ?? 0, fill: '#F1582E' },
      { name: 'Active', count: stat?.active_tasks ?? 0, fill: '#0EA5E9' },
    ],
    [stat],
  )

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="icon-sm" asChild>
            <Link to="/users">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <UserAvatar
            name={user?.full_name ?? 'User'}
            src={user?.avatar_url}
            className="h-12 w-12"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold">
                {user?.full_name ?? 'Member Detail'}
              </h1>
              {user && <Badge>{ROLE_LABELS[user.role]}</Badge>}
              {user && (
                <DepartmentBadges ids={getDepartmentIds(user)} deptMap={deptMap} max={4} />
              )}
            </div>
            <p className="text-xs text-muted-foreground">{user?.email}</p>
          </div>
        </div>

        <ModuleRefreshButton queryKeys={[userKeys.all]} />
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Completed On Time
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="font-display text-2xl font-bold text-[#19A89D]">
              <AnimatedNumber value={stat?.on_time_tasks ?? 0} />
            </span>
            <CheckCircle2 className="h-5 w-5 text-[#19A89D]" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Completed Late
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="font-display text-2xl font-bold text-amber-500">
              <AnimatedNumber value={stat?.late_tasks ?? 0} />
            </span>
            <Clock className="h-5 w-5 text-amber-500" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Currently Overdue
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="font-display text-2xl font-bold text-[#F1582E]">
              <AnimatedNumber value={stat?.overdue_tasks ?? 0} />
            </span>
            <AlertTriangle className="h-5 w-5 text-[#F1582E]" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Logged Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="font-display text-2xl font-bold">
              {formatMinutes(stat?.total_minutes ?? 0)}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Chart + Tasks */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Delivery Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assigned Tasks ({userTasks.length})</CardTitle>
          </CardHeader>
          <CardContent className="max-h-64 overflow-y-auto space-y-2">
            {userTasks.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                No tasks assigned to this user.
              </p>
            ) : (
              userTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openTaskDrawer(t.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-left text-xs hover:bg-muted/60 cursor-pointer"
                >
                  <span className="truncate font-medium">{t.title}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <DueDateBadge dueAt={t.due_at} status={t.status} />
                    <StatusBadge status={t.status} />
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Time Logs */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Time Logs ({timeLogs.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {timeLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No time logs recorded yet.</p>
          ) : (
            timeLogs.slice(0, 12).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between rounded-xl border border-border/60 bg-background/60 px-3.5 py-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() => openTaskDrawer(log.task_id)}
                  className="truncate font-medium hover:text-primary cursor-pointer"
                >
                  {log.task?.title ?? 'Task'}
                </button>
                <span className="font-mono font-semibold text-[#19A89D] tabular-nums">
                  {log.ended_at
                    ? formatMinutes(log.duration_minutes)
                    : 'Running now...'}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </PageTransition>
  )
}
