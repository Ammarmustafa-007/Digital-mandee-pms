import { toast } from 'sonner'
import { queryClient } from './queryClient'
import { supabase } from './supabase'
import { taskKeys } from '@/modules/tasks/queries'
import { fetchTaskById } from '@/modules/tasks/api'
import { notificationKeys } from '@/modules/notifications/queries'
import { timeKeys } from '@/modules/time/queries'
import { useTimerStore } from '@/stores/timerStore'
import type {
  ChecklistItem,
  NotificationItem,
  Task,
  TaskActivity,
  TaskAssignee,
  TaskComment,
  TimeLog,
} from '@/types/pms'

/**
 * Surgical Realtime cache patching: updates specific entities directly inside TanStack Query
 * without blanket refetches when tasks, assignees, checklists, comments, timers, or notifications change.
 */
export function subscribeToPmsRealtime(userId: string): () => void {
  const channel = supabase
    .channel(`pms-realtime-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tasks' },
      async (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = (payload.old as { id?: string })?.id
          if (!oldId) return
          queryClient.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
            old.filter((t) => t.id !== oldId),
          )
          queryClient.removeQueries({ queryKey: taskKeys.detail(oldId) })
          return
        }

        const row = payload.new as Partial<Task> & { id: string }
        if (!row?.id) return

        const existingList = queryClient.getQueryData<Task[]>(taskKeys.list())
        const alreadyInCache = existingList?.some((t) => t.id === row.id)

        if (payload.eventType === 'UPDATE' && alreadyInCache) {
          queryClient.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
            old.map((t) => (t.id === row.id ? { ...t, ...row } : t)),
          )
          queryClient.setQueryData<Task | null>(taskKeys.detail(row.id), (old) =>
            old ? { ...old, ...row } : old,
          )
        } else {
          // New visible task or missing joined relations — fetch just this single task
          try {
            const hydrated = await fetchTaskById(row.id)
            if (hydrated) {
              queryClient.setQueryData<Task[]>(taskKeys.list(), (old = []) => {
                const idx = old.findIndex((t) => t.id === hydrated.id)
                if (idx >= 0) {
                  const next = [...old]
                  next[idx] = hydrated
                  return next
                }
                return [hydrated, ...old]
              })
              queryClient.setQueryData(taskKeys.detail(hydrated.id), hydrated)
            }
          } catch {
            // Task might not be visible to current user under RLS
          }
        }
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'task_assignees' },
      (payload) => {
        const record = (payload.eventType === 'DELETE'
          ? payload.old
          : payload.new) as Partial<TaskAssignee>
        const taskId = record?.task_id
        const assigneeId = record?.user_id
        if (!taskId || !assigneeId) return

        const patchAssignees = (list: TaskAssignee[] = []): TaskAssignee[] => {
          if (payload.eventType === 'DELETE') {
            return list.filter((a) => a.user_id !== assigneeId)
          }
          if (list.some((a) => a.user_id === assigneeId)) return list
          return [...list, payload.new as TaskAssignee]
        }

        queryClient.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
          old.map((t) =>
            t.id === taskId ? { ...t, assignees: patchAssignees(t.assignees) } : t,
          ),
        )
        queryClient.setQueryData<Task | null>(taskKeys.detail(taskId), (old) =>
          old ? { ...old, assignees: patchAssignees(old.assignees) } : old,
        )
        queryClient.invalidateQueries({ queryKey: taskKeys.people(taskId) })
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'checklist_items' },
      (payload) => {
        const record = (payload.eventType === 'DELETE'
          ? payload.old
          : payload.new) as Partial<ChecklistItem>
        const taskId = record?.task_id
        const itemId = record?.id
        if (!taskId || !itemId) return

        const patchChecklist = (items: ChecklistItem[] = []): ChecklistItem[] => {
          if (payload.eventType === 'DELETE') {
            return items.filter((i) => i.id !== itemId)
          }
          const incoming = payload.new as ChecklistItem
          const exists = items.some((i) => i.id === itemId)
          const updated = exists
            ? items.map((i) => (i.id === itemId ? incoming : i))
            : [...items, incoming]
          return [...updated].sort(
            (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
          )
        }

        queryClient.setQueryData<Task[]>(taskKeys.list(), (old = []) =>
          old.map((t) =>
            t.id === taskId
              ? { ...t, checklist_items: patchChecklist(t.checklist_items) }
              : t,
          ),
        )
        queryClient.setQueryData<Task | null>(taskKeys.detail(taskId), (old) =>
          old ? { ...old, checklist_items: patchChecklist(old.checklist_items) } : old,
        )
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'task_comments' },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          const comment = payload.new as TaskComment
          queryClient.setQueryData<TaskComment[]>(
            taskKeys.comments(comment.task_id),
            (old = []) => (old.some((c) => c.id === comment.id) ? old : [...old, comment]),
          )
        } else if (payload.eventType === 'DELETE') {
          const oldComment = payload.old as Partial<TaskComment>
          if (oldComment.task_id && oldComment.id) {
            queryClient.setQueryData<TaskComment[]>(
              taskKeys.comments(oldComment.task_id),
              (old = []) => old.filter((c) => c.id !== oldComment.id),
            )
          }
        }
      },
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'task_activity' },
      (payload) => {
        const entry = payload.new as TaskActivity
        queryClient.setQueryData<TaskActivity[]>(
          taskKeys.activity(entry.task_id),
          (old = []) => (old.some((a) => a.id === entry.id) ? old : [entry, ...old]),
        )
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'time_logs' },
      (payload) => {
        const log = (payload.eventType === 'DELETE'
          ? payload.old
          : payload.new) as Partial<TimeLog>
        if (!log?.task_id) return
        queryClient.invalidateQueries({ queryKey: timeKeys.taskSummary(log.task_id) })

        if (log.user_id === userId) {
          if (payload.eventType === 'INSERT' && !log.ended_at && log.id && log.started_at) {
            const list = queryClient.getQueryData<Task[]>(taskKeys.list())
            const title = list?.find((t) => t.id === log.task_id)?.title ?? 'Active Task'
            useTimerStore.getState().setActiveTimer({
              id: log.id,
              task_id: log.task_id,
              task_title: title,
              user_id: userId,
              started_at: log.started_at,
              note: log.note ?? null,
            })
          } else if (payload.eventType === 'UPDATE' && log.ended_at) {
            const current = useTimerStore.getState().activeTimer
            if (current?.id === log.id) {
              useTimerStore.getState().setActiveTimer(null)
            }
          }
        }
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.eventType === 'INSERT') {
          const item = payload.new as NotificationItem
          queryClient.setQueryData<NotificationItem[]>(
            notificationKeys.list(userId),
            (old = []) => (old.some((n) => n.id === item.id) ? old : [item, ...old]),
          )
          toast(item.title || 'Notification', {
            description: item.body,
          })
        } else if (payload.eventType === 'UPDATE') {
          const item = payload.new as NotificationItem
          queryClient.setQueryData<NotificationItem[]>(
            notificationKeys.list(userId),
            (old = []) => old.map((n) => (n.id === item.id ? item : n)),
          )
        }
      },
    )
    .subscribe()

  return () => {
    void supabase.removeChannel(channel)
  }
}
