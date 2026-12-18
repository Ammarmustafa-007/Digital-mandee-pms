import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { ChecklistItem, Task, TaskComment, TaskStatus } from '@/types/pms'
import {
  addChecklistItem,
  addTaskAssignee,
  addTaskComment,
  createTaskWithRelations,
  deleteChecklistItem,
  deleteTaskById,
  fetchTaskActivity,
  fetchTaskById,
  fetchTaskComments,
  fetchTaskPeople,
  fetchTasks,
  removeTaskAssignee,
  toggleChecklistItem,
  updateTaskFields,
  type CreateTaskInput,
} from './api'

export const taskKeys = {
  all: ['tasks'] as const,
  list: () => [...taskKeys.all, 'list'] as const,
  detail: (id: string) => [...taskKeys.all, 'detail', id] as const,
  people: (id: string) => [...taskKeys.all, 'people', id] as const,
  comments: (id: string) => [...taskKeys.all, 'comments', id] as const,
  activity: (id: string) => [...taskKeys.all, 'activity', id] as const,
}

export function useTasks() {
  return useQuery({
    queryKey: taskKeys.list(),
    queryFn: fetchTasks,
  })
}

export function useTaskDetail(taskId: string | null | undefined) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: taskKeys.detail(taskId ?? 'none'),
    queryFn: () => fetchTaskById(taskId!),
    enabled: Boolean(taskId),
    initialData: () => {
      if (!taskId) return undefined
      const list = qc.getQueryData<Task[]>(taskKeys.list())
      return list?.find((t) => t.id === taskId)
    },
  })
}

export function useTaskPeople(taskId: string | null | undefined) {
  return useQuery({
    queryKey: taskKeys.people(taskId ?? 'none'),
    queryFn: () => fetchTaskPeople(taskId!),
    enabled: Boolean(taskId),
  })
}

export function useTaskComments(taskId: string | null | undefined) {
  return useQuery({
    queryKey: taskKeys.comments(taskId ?? 'none'),
    queryFn: () => fetchTaskComments(taskId!),
    enabled: Boolean(taskId),
  })
}

export function useTaskActivity(taskId: string | null | undefined) {
  return useQuery({
    queryKey: taskKeys.activity(taskId ?? 'none'),
    queryFn: () => fetchTaskActivity(taskId!),
    enabled: Boolean(taskId),
  })
}

export function useCreateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTaskInput) => createTaskWithRelations(input),
    onSuccess: (created) => {
      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) => [
        created,
        ...old.filter((t) => t.id !== created.id),
      ])
      qc.setQueryData(taskKeys.detail(created.id), created)
      qc.invalidateQueries({ queryKey: ['departments', 'stats'] })
      qc.invalidateQueries({ queryKey: ['users', 'stats'] })
      toast.success(`Task "${created.title}" created`)
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useUpdateTaskStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: TaskStatus }) =>
      updateTaskFields(taskId, { status }),
    onMutate: async ({ taskId, status }) => {
      await qc.cancelQueries({ queryKey: taskKeys.list() })
      await qc.cancelQueries({ queryKey: taskKeys.detail(taskId) })

      const prevList = qc.getQueryData<Task[]>(taskKeys.list())
      const prevDetail = qc.getQueryData<Task | null>(taskKeys.detail(taskId))
      const nowIso = new Date().toISOString()

      const patchTask = (task: Task): Task => ({
        ...task,
        status,
        completed_at: status === 'done' ? nowIso : null,
        updated_at: nowIso,
      })

      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
        old.map((t) => (t.id === taskId ? patchTask(t) : t)),
      )
      qc.setQueryData<Task | null>(taskKeys.detail(taskId), (old) =>
        old ? patchTask(old) : old,
      )

      return { prevList, prevDetail }
    },
    onSuccess: (updated) => {
      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
        old.map((t) => (t.id === updated.id ? updated : t)),
      )
      qc.setQueryData(taskKeys.detail(updated.id), updated)
      qc.invalidateQueries({ queryKey: taskKeys.activity(updated.id) })
      qc.invalidateQueries({ queryKey: ['departments', 'stats'] })
      qc.invalidateQueries({ queryKey: ['users', 'stats'] })
    },
    onError: (err: Error, vars, ctx) => {
      if (ctx?.prevList) qc.setQueryData(taskKeys.list(), ctx.prevList)
      if (ctx?.prevDetail !== undefined)
        qc.setQueryData(taskKeys.detail(vars.taskId), ctx.prevDetail)
      toast.error(err.message || 'Status update failed')
    },
  })
}

export function useUpdateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      taskId,
      updates,
    }: {
      taskId: string
      updates: Parameters<typeof updateTaskFields>[1]
    }) => updateTaskFields(taskId, updates),
    onSuccess: (updated) => {
      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
        old.map((t) => (t.id === updated.id ? updated : t)),
      )
      qc.setQueryData(taskKeys.detail(updated.id), updated)
      qc.invalidateQueries({ queryKey: taskKeys.activity(updated.id) })
      toast.success('Task updated')
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useDeleteTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteTaskById,
    onMutate: async (taskId) => {
      await qc.cancelQueries({ queryKey: taskKeys.list() })
      const prevList = qc.getQueryData<Task[]>(taskKeys.list())
      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
        old.filter((t) => t.id !== taskId),
      )
      return { prevList }
    },
    onSuccess: (_void, taskId) => {
      qc.removeQueries({ queryKey: taskKeys.detail(taskId) })
      qc.invalidateQueries({ queryKey: ['departments', 'stats'] })
      qc.invalidateQueries({ queryKey: ['users', 'stats'] })
      toast.success('Task deleted')
    },
    onError: (err: Error, _taskId, ctx) => {
      if (ctx?.prevList) qc.setQueryData(taskKeys.list(), ctx.prevList)
      toast.error(err.message)
    },
  })
}

export function useToggleChecklistItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      itemId,
      isDone,
    }: {
      taskId: string
      itemId: string
      isDone: boolean
    }) => toggleChecklistItem({ itemId, isDone }),
    onMutate: async ({ taskId, itemId, isDone }) => {
      await qc.cancelQueries({ queryKey: taskKeys.list() })
      await qc.cancelQueries({ queryKey: taskKeys.detail(taskId) })
      const prevList = qc.getQueryData<Task[]>(taskKeys.list())
      const prevDetail = qc.getQueryData<Task | null>(taskKeys.detail(taskId))

      const updateItem = (items: ChecklistItem[] = []) =>
        items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                is_done: isDone,
                done_at: isDone ? new Date().toISOString() : null,
              }
            : item,
        )

      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
        old.map((t) =>
          t.id === taskId ? { ...t, checklist_items: updateItem(t.checklist_items) } : t,
        ),
      )
      qc.setQueryData<Task | null>(taskKeys.detail(taskId), (old) =>
        old ? { ...old, checklist_items: updateItem(old.checklist_items) } : old,
      )

      return { prevList, prevDetail }
    },
    onSuccess: (updatedItem, vars) => {
      const mergeItem = (items: ChecklistItem[] = []) =>
        items.map((i) => (i.id === updatedItem.id ? updatedItem : i))
      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
        old.map((t) =>
          t.id === vars.taskId ? { ...t, checklist_items: mergeItem(t.checklist_items) } : t,
        ),
      )
      qc.setQueryData<Task | null>(taskKeys.detail(vars.taskId), (old) =>
        old ? { ...old, checklist_items: mergeItem(old.checklist_items) } : old,
      )
      qc.invalidateQueries({ queryKey: taskKeys.activity(vars.taskId) })
    },
    onError: (err: Error, vars, ctx) => {
      if (ctx?.prevList) qc.setQueryData(taskKeys.list(), ctx.prevList)
      if (ctx?.prevDetail !== undefined)
        qc.setQueryData(taskKeys.detail(vars.taskId), ctx.prevDetail)
      toast.error(err.message || 'Could not update checklist')
    },
  })
}

export function useAddChecklistItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: addChecklistItem,
    onSuccess: (item, vars) => {
      const append = (items: ChecklistItem[] = []) =>
        items.some((i) => i.id === item.id) ? items : [...items, item]
      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
        old.map((t) =>
          t.id === vars.taskId ? { ...t, checklist_items: append(t.checklist_items) } : t,
        ),
      )
      qc.setQueryData<Task | null>(taskKeys.detail(vars.taskId), (old) =>
        old ? { ...old, checklist_items: append(old.checklist_items) } : old,
      )
      qc.invalidateQueries({ queryKey: taskKeys.activity(vars.taskId) })
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useDeleteChecklistItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId }: { taskId: string; itemId: string }) =>
      deleteChecklistItem(itemId),
    onMutate: async ({ taskId, itemId }) => {
      const prevList = qc.getQueryData<Task[]>(taskKeys.list())
      const prevDetail = qc.getQueryData<Task | null>(taskKeys.detail(taskId))
      const remove = (items: ChecklistItem[] = []) => items.filter((i) => i.id !== itemId)
      qc.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
        old.map((t) =>
          t.id === taskId ? { ...t, checklist_items: remove(t.checklist_items) } : t,
        ),
      )
      qc.setQueryData<Task | null>(taskKeys.detail(taskId), (old) =>
        old ? { ...old, checklist_items: remove(old.checklist_items) } : old,
      )
      return { prevList, prevDetail }
    },
    onError: (err: Error, vars, ctx) => {
      if (ctx?.prevList) qc.setQueryData(taskKeys.list(), ctx.prevList)
      if (ctx?.prevDetail !== undefined)
        qc.setQueryData(taskKeys.detail(vars.taskId), ctx.prevDetail)
      toast.error(err.message)
    },
  })
}

export function useAddTaskAssignee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: addTaskAssignee,
    onSuccess: (_v, vars) => {
      qc.invalidateQueries({ queryKey: taskKeys.detail(vars.taskId) })
      qc.invalidateQueries({ queryKey: taskKeys.list() })
      qc.invalidateQueries({ queryKey: taskKeys.people(vars.taskId) })
      qc.invalidateQueries({ queryKey: taskKeys.activity(vars.taskId) })
      toast.success('Assignee added')
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useRemoveTaskAssignee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: removeTaskAssignee,
    onSuccess: (_v, vars) => {
      qc.invalidateQueries({ queryKey: taskKeys.detail(vars.taskId) })
      qc.invalidateQueries({ queryKey: taskKeys.list() })
      qc.invalidateQueries({ queryKey: taskKeys.activity(vars.taskId) })
      toast.success('Assignee removed')
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useAddTaskComment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: addTaskComment,
    onSuccess: (comment, vars) => {
      qc.setQueryData<TaskComment[]>(taskKeys.comments(vars.taskId), (old = []) =>
        old.some((c) => c.id === comment.id) ? old : [...old, comment],
      )
      qc.invalidateQueries({ queryKey: taskKeys.activity(vars.taskId) })
    },
    onError: (err: Error) => toast.error(err.message),
  })
}
