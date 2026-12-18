import * as React from 'react'
import { Building2, Clock, Pencil, Plus, Trash2, Users } from 'lucide-react'
import {
  departmentKeys,
  useCreateDepartment,
  useDeleteDepartment,
  useDepartmentStats,
  useDepartments,
  useUpdateDepartment,
} from './queries'
import { formatMinutes } from '@/lib/utils'
import type { Department } from '@/types/pms'
import { PageTransition } from '@/components/motion/MotionPrimitives'
import { ModuleRefreshButton } from '@/components/layout/ModuleRefreshButton'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label, Skeleton } from '@/components/ui/primitives'

const PRESET_COLORS = [
  '#F1582E',
  '#19A89D',
  '#8B5CF6',
  '#0EA5E9',
  '#EC4899',
  '#F59E0B',
  '#10B981',
  '#6366F1',
]

export function DepartmentsPage() {
  const { data: departments = [], isLoading } = useDepartments()
  const { data: stats = [] } = useDepartmentStats()
  const createDept = useCreateDepartment()
  const updateDept = useUpdateDepartment()
  const deleteDept = useDeleteDepartment()

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Department | null>(null)
  const [name, setName] = React.useState('')
  const [color, setColor] = React.useState('#19A89D')

  const statsMap = React.useMemo(
    () => new Map(stats.map((s) => [s.department_id, s])),
    [stats],
  )

  const openNew = () => {
    setEditing(null)
    setName('')
    setColor('#19A89D')
    setDialogOpen(true)
  }

  const openEdit = (dept: Department) => {
    setEditing(dept)
    setName(dept.name)
    setColor(dept.color)
    setDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    if (editing) {
      await updateDept.mutateAsync({ id: editing.id, name, color })
    } else {
      await createDept.mutateAsync({ name, color })
    }
    setDialogOpen(false)
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Departments</h1>
          <p className="text-xs text-muted-foreground">
            Manage Digital Mandee teams, member capacity, and department colors.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ModuleRefreshButton queryKeys={[departmentKeys.all]} />
          <Button type="button" onClick={openNew}>
            <Plus className="h-4 w-4" />
            Add Department
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => {
            const st = statsMap.get(dept.id)
            return (
              <Card key={dept.id} className="group overflow-hidden">
                <div className="h-1.5 w-full" style={{ backgroundColor: dept.color }} />
                <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${dept.color}1C`, color: dept.color }}
                    >
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{dept.name}</CardTitle>
                      <p className="text-[11px] text-muted-foreground">
                        {st?.active_tasks ?? 0} active · {st?.overdue_tasks ?? 0} overdue
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => openEdit(dept)}
                      aria-label={`Edit ${dept.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="hover:text-destructive"
                      onClick={() => deleteDept.mutate(dept.id)}
                      aria-label={`Delete ${dept.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="grid grid-cols-2 gap-2 pt-2">
                  <div className="rounded-xl bg-muted/50 px-3 py-2">
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Users className="h-3 w-3" />
                      Members
                    </p>
                    <p className="mt-0.5 font-display text-lg font-bold tabular-nums">
                      {st?.member_count ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-muted/50 px-3 py-2">
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      Time Logged
                    </p>
                    <p className="mt-0.5 font-display text-lg font-bold tabular-nums">
                      {formatMinutes(st?.total_minutes ?? 0)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Department' : 'New Department'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dept-name">Department Name</Label>
              <Input
                id="dept-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Paid Media & Performance"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Color Accent</Label>
              <div className="flex flex-wrap items-center gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                      color === c ? 'scale-110 border-foreground' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
                <Input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-8 w-12 p-1 cursor-pointer"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createDept.isPending || updateDept.isPending}
              >
                {editing ? 'Save Changes' : 'Create Department'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageTransition>
  )
}
