import * as React from 'react'
import { format, subDays } from 'date-fns'
import { Download, Clock } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTimeLogs, timeKeys } from '@/modules/time/queries'
import { useUsers } from '@/modules/users/queries'
import { useDepartments } from '@/modules/departments/queries'
import { useUIStore } from '@/stores/uiStore'
import { formatMinutes } from '@/lib/utils'
import { PageTransition } from '@/components/motion/MotionPrimitives'
import { ModuleRefreshButton } from '@/components/layout/ModuleRefreshButton'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label, Skeleton } from '@/components/ui/primitives'

export function ReportsPage() {
  const openTaskDrawer = useUIStore((s) => s.openTaskDrawer)
  const [fromDate, setFromDate] = React.useState(() =>
    format(subDays(new Date(), 30), 'yyyy-MM-dd'),
  )
  const [toDate, setToDate] = React.useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [userFilter, setUserFilter] = React.useState<string>('all')
  const [deptFilter, setDeptFilter] = React.useState<string>('all')

  const { data: logs = [], isLoading } = useTimeLogs({
    from: fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : undefined,
    to: toDate ? new Date(`${toDate}T23:59:59`).toISOString() : undefined,
    userId: userFilter === 'all' ? undefined : userFilter,
  })
  const { data: users = [] } = useUsers()
  const { data: departments = [] } = useDepartments()

  const userMap = React.useMemo(() => new Map(users.map((u) => [u.id, u])), [users])
  const deptMap = React.useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments],
  )

  const filteredLogs = React.useMemo(() => {
    if (deptFilter === 'all') return logs
    return logs.filter((l) => l.task?.department_id === deptFilter)
  }, [logs, deptFilter])

  const totalMinutes = React.useMemo(
    () => filteredLogs.reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0),
    [filteredLogs],
  )

  const chartByUser = React.useMemo(() => {
    const map = new Map<string, { name: string; hours: number }>()
    for (const log of filteredLogs) {
      const person = userMap.get(log.user_id)
      const name = person?.full_name ?? 'Member'
      const cur = map.get(log.user_id) ?? { name, hours: 0 }
      cur.hours = Number((cur.hours + (log.duration_minutes ?? 0) / 60).toFixed(2))
      map.set(log.user_id, cur)
    }
    return Array.from(map.values()).sort((a, b) => b.hours - a.hours)
  }, [filteredLogs, userMap])

  const exportCsv = () => {
    const headers = [
      'Member',
      'Email',
      'Department',
      'Task',
      'Started At',
      'Ended At',
      'Minutes',
      'Note',
    ]
    const rows = filteredLogs.map((l) => {
      const person = userMap.get(l.user_id)
      const dept = l.task?.department_id ? deptMap.get(l.task.department_id) : null
      return [
        person?.full_name ?? l.user_id,
        person?.email ?? '',
        dept?.name ?? '',
        l.task?.title ?? l.task_id,
        l.started_at,
        l.ended_at ?? 'Running',
        String(l.duration_minutes ?? 0),
        l.note ?? '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    })
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `digital-mandee-time-report-${fromDate}-to-${toDate}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Time Reports</h1>
          <p className="text-xs text-muted-foreground">
            Filter time logs by date range, member, and department, or export CSV.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ModuleRefreshButton queryKeys={[timeKeys.all]} />
          <Button type="button" variant="secondary" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-border/80 bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor="rep-from">From Date</Label>
          <Input
            id="rep-from"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rep-to">To Date</Label>
          <Input
            id="rep-to"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Member</Label>
          <Select value={userFilter} onValueChange={setUserFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Members" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Members</SelectItem>
              {users.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Department</Label>
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Departments" />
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
        </div>
      </div>

      {/* Summary + Chart */}
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <Card className="flex flex-col justify-center p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#19A89D]/14 text-[#19A89D]">
            <Clock className="h-5 w-5" />
          </div>
          <p className="mt-4 text-xs font-medium text-muted-foreground">
            Total Tracked Time
          </p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums">
            {formatMinutes(totalMinutes)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Across {filteredLogs.length} sessions
          </p>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hours by Team Member</CardTitle>
          </CardHeader>
          <CardContent className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartByUser}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="hours" name="Hours" fill="#19A89D" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Started</th>
                <th className="px-4 py-3">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                    No time logs found in this range.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const member = userMap.get(log.user_id)
                  const dept = log.task?.department_id
                    ? deptMap.get(log.task.department_id)
                    : null
                  return (
                    <tr key={log.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3 font-medium">
                        {member?.full_name ?? 'Member'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openTaskDrawer(log.task_id)}
                          className="font-medium hover:text-primary cursor-pointer"
                        >
                          {log.task?.title ?? 'Task'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {dept?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {format(new Date(log.started_at), 'MMM d, h:mm a')}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#19A89D] tabular-nums">
                        {log.ended_at ? formatMinutes(log.duration_minutes) : 'Running'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </PageTransition>
  )
}
