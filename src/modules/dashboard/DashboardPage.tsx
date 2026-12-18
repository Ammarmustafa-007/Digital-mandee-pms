import * as React from 'react'
import { Link } from '@tanstack/react-router'
import { isToday, isThisWeek } from 'date-fns'
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  TrendingUp,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '@/modules/auth/AuthContext'
import { useTasks, taskKeys } from '@/modules/tasks/queries'
import { useDepartmentStats, departmentKeys } from '@/modules/departments/queries'
import { useUsers, useUserStats, userKeys } from '@/modules/users/queries'
import { useUIStore } from '@/stores/uiStore'
import { canCreateTask, ROLE_LABELS } from '@/lib/permissions'
import { formatMinutes, isOverdue } from '@/lib/utils'
import { AnimatedNumber, PageTransition } from '@/components/motion/MotionPrimitives'
import { ModuleRefreshButton } from '@/components/layout/ModuleRefreshButton'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/primitives'
import { DueDateBadge, PriorityBadge, StatusBadge } from '@/modules/tasks/components/TaskBadges'

export function DashboardPage() {
  const { profile } = useAuth()
  const openTaskDrawer = useUIStore((s) => s.openTaskDrawer)
  const openCreateTask = useUIStore((s) => s.openCreateTask)

  const { data: tasks = [], isLoading: tasksLoading } = useTasks()
  const { data: deptStats = [] } = useDepartmentStats()
  const { data: userStats = [] } = useUserStats()
  const { data: users = [] } = useUsers()

  const role = profile?.role ?? 'junior'

  const metrics = React.useMemo(() => {
    const active = tasks.filter((t) => t.status !== 'done').length
    const overdue = tasks.filter((t) => isOverdue(t.due_at, t.status)).length
    const doneToday = tasks.filter(
      (t) => t.status === 'done' && t.completed_at && isToday(new Date(t.completed_at)),
    ).length
    const dueToday = tasks.filter(
      (t) => t.status !== 'done' && t.due_at && isToday(new Date(t.due_at)),
    ).length
    const dueThisWeek = tasks.filter(
      (t) =>
        t.status !== 'done' &&
        t.due_at &&
        isThisWeek(new Date(t.due_at), { weekStartsOn: 1 }),
    ).length

    const hodCount = users.filter((u) => u.is_active && u.role === 'hod').length
    const tlCount = users.filter((u) => u.is_active && u.role === 'tl').length
    const juniorCount = users.filter((u) => u.is_active && u.role === 'junior').length

    return {
      active,
      overdue,
      doneToday,
      dueToday,
      dueThisWeek,
      hodCount,
      tlCount,
      juniorCount,
    }
  }, [tasks, users])

  const lateOrOverdueTasks = React.useMemo(
    () =>
      tasks
        .filter((t) => isOverdue(t.due_at, t.status))
        .sort(
          (a, b) =>
            new Date(a.due_at ?? 0).getTime() - new Date(b.due_at ?? 0).getTime(),
        )
        .slice(0, 8),
    [tasks],
  )

  const topPerformers = React.useMemo(
    () =>
      [...userStats]
        .filter((u) => u.is_active)
        .sort((a, b) => b.on_time_tasks - a.on_time_tasks || b.total_minutes - a.total_minutes)
        .slice(0, 5),
    [userStats],
  )

  const deptChartData = React.useMemo(
    () =>
      deptStats.map((d) => ({
        name: d.name,
        hours: Number((d.total_minutes / 60).toFixed(1)),
        active: d.active_tasks,
        color: d.color,
      })),
    [deptStats],
  )

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Welcome back, {profile?.full_name.split(' ')[0] ?? 'Team'}
            </h1>
            {profile && <Badge>{ROLE_LABELS[profile.role]}</Badge>}
          </div>
          <p className="text-xs text-muted-foreground">
            {role === 'admin'
              ? 'Agency-wide velocity, department time allocation, and delivery health.'
              : role === 'junior'
                ? 'Your assigned workload for today, this week, and priority deadlines.'
                : 'Your department workload, team delivery pace, and priority tasks.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ModuleRefreshButton
            queryKeys={[taskKeys.all, departmentKeys.all, userKeys.all]}
          />
          {canCreateTask(profile) && (
            <Button type="button" onClick={() => openCreateTask('todo')}>
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          )}
        </div>
      </div>

      {/* Primary KPI Cards */}
      {tasksLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Active Tasks
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="font-display text-3xl font-bold">
                <AnimatedNumber value={metrics.active} />
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/12 text-sky-500">
                <Layers className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Overdue Tasks
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="font-display text-3xl font-bold text-[#F1582E]">
                <AnimatedNumber value={metrics.overdue} />
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1582E]/12 text-[#F1582E]">
                <AlertTriangle className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Done Today
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="font-display text-3xl font-bold text-[#19A89D]">
                <AnimatedNumber value={metrics.doneToday} />
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#19A89D]/14 text-[#19A89D]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          {role === 'admin' ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Active Headcount
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <div>
                  <span className="font-display text-2xl font-bold">
                    <AnimatedNumber
                      value={metrics.hodCount + metrics.tlCount + metrics.juniorCount}
                    />
                  </span>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {metrics.hodCount} HOD · {metrics.tlCount} TL · {metrics.juniorCount} Jr
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/12 text-violet-500">
                  <Users className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Due This Week
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <div>
                  <span className="font-display text-3xl font-bold">
                    <AnimatedNumber value={metrics.dueThisWeek} />
                  </span>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {metrics.dueToday} due today
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/12 text-amber-500">
                  <Clock className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Admin & Manager Charts + Performers */}
      {role !== 'junior' && (
        <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#19A89D]" />
                Hours Logged by Department
              </CardTitle>
              <CardDescription>
                Live cumulative hours across Digital Mandee departments
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={deptChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                  barCategoryGap="28%"
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                  />
                  <Tooltip cursor={{ opacity: 0.08 }} formatter={(v) => [`${v} h`, 'Hours']} />
                  <Bar dataKey="hours" name="Hours" radius={[0, 8, 8, 0]} minPointSize={3}>
                    {deptChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#F1582E]" />
                Top Performers
              </CardTitle>
              <CardDescription>Ranked by on-time completions and tracked hours</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {topPerformers.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No performance data yet.
                </p>
              ) : (
                topPerformers.map((p, idx) => (
                  <Link
                    key={p.user_id}
                    to="/users/$userId"
                    params={{ userId: p.user_id }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/60 px-3 py-2.5 hover:bg-muted/60 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-4 text-xs font-bold text-muted-foreground tabular-nums">
                        #{idx + 1}
                      </span>
                      <UserAvatar
                        name={p.full_name}
                        src={p.avatar_url}
                        className="h-8 w-8"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{p.full_name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {p.on_time_tasks} on-time · {p.late_tasks} late
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="tabular-nums shrink-0">
                      {formatMinutes(p.total_minutes)}
                    </Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Overdue / Priority Attention List + Junior Quick Focus */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>
                {lateOrOverdueTasks.length > 0 ? 'Overdue & Needs Attention' : 'Schedule Healthy'}
              </CardTitle>
              <CardDescription>
                Tasks past their due deadline requiring immediate follow-up
              </CardDescription>
            </div>
            <Button type="button" variant="ghost" size="sm" asChild>
              <Link to="/tasks" search={{ scope: 'overdue' }}>
                View all
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {lateOrOverdueTasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Zero overdue tasks right now. Great pace!
              </p>
            ) : (
              lateOrOverdueTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openTaskDrawer(t.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2.5 text-left text-xs hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{t.title}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {t.department?.name ?? 'General'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <DueDateBadge dueAt={t.due_at} status={t.status} />
                    <PriorityBadge priority={t.priority} />
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Activity Queue</CardTitle>
              <CardDescription>Click any task to open the live slide-over drawer</CardDescription>
            </div>
            <Button type="button" variant="ghost" size="sm" asChild>
              <Link to="/tasks">All tasks</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {tasks.slice(0, 6).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openTaskDrawer(t.id)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/60 px-3 py-2.5 text-left text-xs hover:bg-muted/60 transition-colors cursor-pointer"
              >
                <span className="truncate font-medium">{t.title}</span>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={t.status} />
                </div>
              </button>
            ))}
            {tasks.length === 0 && (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No tasks created yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  )
}
