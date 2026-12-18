import * as React from 'react'
import { getDepartmentIds } from '@/lib/permissions'
import { useForm } from '@tanstack/react-form'
import { z } from 'zod'
import { Plus, Trash2, Check, UserCheck } from 'lucide-react'
import { useAuth } from '@/modules/auth/AuthContext'
import { useUIStore } from '@/stores/uiStore'
import { useDepartments } from '@/modules/departments/queries'
import { useCategories } from '@/modules/categories/queries'
import { useAssignableUsers } from '@/modules/users/queries'
import { useCreateTask } from '@/modules/tasks/queries'
import { ROLE_LABELS } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import type { TaskPriority, TaskStatus } from '@/types/pms'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { UserAvatar } from '@/components/ui/avatar'

const taskSchema = z.object({
  title: z.string().trim().min(2, 'Task title must be at least 2 characters'),
  description: z.string(),
  category_id: z.string(),
  department_id: z.string(),
  owner_id: z.string().min(1, 'Select an owner'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  status: z.enum(['todo', 'in_progress', 'in_review', 'done']),
  due_at: z.string(),
  estimated_minutes: z.string(),
})

export function CreateTaskDialog() {
  const { profile } = useAuth()
  const { createTaskOpen, closeCreateTask, defaultCreateStatus } = useUIStore()
  const { data: departments = [] } = useDepartments()
  const { data: categories = [] } = useCategories()
  const { data: assignableUsers = [] } = useAssignableUsers()
  const createTask = useCreateTask()

  const [selectedAssignees, setSelectedAssignees] = React.useState<string[]>([])
  const [checklistInput, setChecklistInput] = React.useState('')
  const [checklistItems, setChecklistItems] = React.useState<string[]>([])
  const [formError, setFormError] = React.useState<string | null>(null)

  const isAdmin = profile?.role === 'admin'
  // Admin can file a task in any department; HOD/TL only in the departments they belong to
  const myDeptIds = React.useMemo(() => getDepartmentIds(profile), [profile])
  const deptOptions = React.useMemo(
    () => (isAdmin ? departments : departments.filter((d) => myDeptIds.includes(d.id))),
    [isAdmin, departments, myDeptIds],
  )
  const defaultDept = profile?.department_id ?? deptOptions[0]?.id ?? ''

  const form = useForm({
    defaultValues: {
      title: '',
      description: '',
      category_id: categories[0]?.id ?? '',
      department_id: defaultDept,
      owner_id: profile?.id ?? '',
      priority: 'medium' as TaskPriority,
      status: defaultCreateStatus as TaskStatus,
      due_at: '',
      estimated_minutes: '',
    },
    onSubmit: async ({ value }) => {
      setFormError(null)
      const parsed = taskSchema.safeParse(value)
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? 'Please check task fields')
        return
      }
      if (!profile) return

      await createTask.mutateAsync({
        title: parsed.data.title,
        description: parsed.data.description,
        category_id: parsed.data.category_id || null,
        department_id:
          isAdmin || myDeptIds.includes(parsed.data.department_id)
            ? parsed.data.department_id || null
            : profile.department_id,
        created_by: profile.id,
        owner_id: parsed.data.owner_id || profile.id,
        priority: parsed.data.priority,
        status: parsed.data.status,
        start_date: null,
        due_at: parsed.data.due_at ? new Date(parsed.data.due_at).toISOString() : null,
        estimated_minutes: parsed.data.estimated_minutes
          ? Number(parsed.data.estimated_minutes)
          : null,
        assignee_ids: selectedAssignees,
        checklist_texts: checklistItems,
      })

      form.reset()
      setSelectedAssignees([])
      setChecklistItems([])
      setChecklistInput('')
      closeCreateTask()
    },
  })

  React.useEffect(() => {
    if (createTaskOpen) {
      form.setFieldValue('status', defaultCreateStatus)
      if (profile?.id && !form.getFieldValue('owner_id')) {
        form.setFieldValue('owner_id', profile.id)
      }
      if (defaultDept && !form.getFieldValue('department_id')) {
        form.setFieldValue('department_id', defaultDept)
      }
      if (categories[0]?.id && !form.getFieldValue('category_id')) {
        form.setFieldValue('category_id', categories[0].id)
      }
    }
  }, [createTaskOpen, defaultCreateStatus, profile?.id, defaultDept, categories, form])

  const toggleAssignee = (userId: string) => {
    setSelectedAssignees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    )
  }

  const addChecklistRow = () => {
    const trimmed = checklistInput.trim()
    if (!trimmed) return
    setChecklistItems((prev) => [...prev, trimmed])
    setChecklistInput('')
  }

  return (
    <Dialog open={createTaskOpen} onOpenChange={(open) => !open && closeCreateTask()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Task</DialogTitle>
          <DialogDescription>
            Assignee options are automatically filtered by your hierarchy permissions.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void form.handleSubmit()
          }}
          className="space-y-4"
        >
          <form.Field name="title">
            {(field) => (
              <div className="space-y-1.5">
                <Label htmlFor="task-title">Task Title *</Label>
                <Input
                  id="task-title"
                  placeholder="e.g. Eid Reel Shoot & Motion Edit for Brand X"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  required
                />
              </div>
            )}
          </form.Field>

          <form.Field name="description">
            {(field) => (
              <div className="space-y-1.5">
                <Label htmlFor="task-desc">Brief / Deliverables</Label>
                <Textarea
                  id="task-desc"
                  placeholder="Scope, references, deliverables, and review criteria..."
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
              </div>
            )}
          </form.Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <form.Field name="category_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={field.state.value} onValueChange={field.handleChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: c.color }}
                            />
                            {c.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>

            <form.Field name="department_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Department</Label>
                  <Select
                    value={field.state.value}
                    onValueChange={field.handleChange}
                    disabled={!isAdmin && deptOptions.length <= 1}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      {deptOptions.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: d.color }}
                            />
                            {d.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <form.Field name="priority">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Priority</Label>
                  <Select
                    value={field.state.value}
                    onValueChange={(v) => field.handleChange(v as TaskPriority)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>

            <form.Field name="status">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Initial Status</Label>
                  <Select
                    value={field.state.value}
                    onValueChange={(v) => field.handleChange(v as TaskStatus)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todo">To Do</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="in_review">In Review</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>

            <form.Field name="estimated_minutes">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="task-est">Estimated (min)</Label>
                  <Input
                    id="task-est"
                    type="number"
                    min={0}
                    placeholder="e.g. 90"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </div>
              )}
            </form.Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <form.Field name="due_at">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor="task-due">Due Date & Time</Label>
                  <Input
                    id="task-due"
                    type="datetime-local"
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="owner_id">
              {(field) => (
                <div className="space-y-1.5">
                  <Label>Task Owner</Label>
                  <Select value={field.state.value} onValueChange={field.handleChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select owner" />
                    </SelectTrigger>
                    <SelectContent>
                      {profile && (
                        <SelectItem value={profile.id}>
                          {profile.full_name} (You)
                        </SelectItem>
                      )}
                      {assignableUsers
                        .filter((u) => u.id !== profile?.id)
                        .map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.full_name} · {ROLE_LABELS[u.role]}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>
          </div>

          {/* Role-filtered Assignee Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Assign Team Members</Label>
              <span className="text-[11px] text-muted-foreground">
                {selectedAssignees.length} selected
              </span>
            </div>
            <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border border-border bg-background/50 p-2 sm:grid-cols-2">
              {assignableUsers.length === 0 ? (
                <p className="col-span-2 py-3 text-center text-xs text-muted-foreground">
                  No assignable members available under your role.
                </p>
              ) : (
                assignableUsers.map((u) => {
                  const selected = selectedAssignees.includes(u.id)
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleAssignee(u.id)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-xs transition-all cursor-pointer',
                        selected
                          ? 'border-[#19A89D] bg-[#19A89D]/10 text-foreground'
                          : 'border-transparent hover:bg-muted/70',
                      )}
                    >
                      <UserAvatar name={u.full_name} src={u.avatar_url} className="h-7 w-7" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{u.full_name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {ROLE_LABELS[u.role]}
                        </p>
                      </div>
                      {selected ? (
                        <Check className="h-4 w-4 shrink-0 text-[#19A89D]" />
                      ) : (
                        <UserCheck className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Checklist Builder */}
          <div className="space-y-2">
            <Label>Initial Checklist (Optional)</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Add deliverable step and press Enter..."
                value={checklistInput}
                onChange={(e) => setChecklistInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addChecklistRow()
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={addChecklistRow}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </div>
            {checklistItems.length > 0 && (
              <ul className="space-y-1.5 rounded-xl border border-border/70 bg-muted/30 p-2">
                {checklistItems.map((item, i) => (
                  <li
                    key={`${item}-${i}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate">{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setChecklistItems((prev) => prev.filter((_, idx) => idx !== i))
                      }
                      className="text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {formError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeCreateTask}>
              Cancel
            </Button>
            <Button type="submit" disabled={createTask.isPending}>
              {createTask.isPending ? 'Creating...' : 'Create Task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
