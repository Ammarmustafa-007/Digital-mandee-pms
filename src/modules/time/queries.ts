import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useTimerStore } from '@/stores/timerStore'
import {
  fetchActiveTimer,
  fetchTaskTimeSummary,
  fetchTimeLogs,
  startTaskTimer,
  stopTaskTimer,
} from './api'

export const timeKeys = {
  all: ['time'] as const,
  active: (userId: string) => [...timeKeys.all, 'active', userId] as const,
  logs: (filters?: { from?: string; to?: string; userId?: string }) =>
    [...timeKeys.all, 'logs', filters ?? {}] as const,
  taskSummary: (taskId: string) => [...timeKeys.all, 'task-summary', taskId] as const,
}

export function useActiveTimer(userId: string | undefined) {
  const hydrate = useTimerStore((s) => s.hydrateFromTimeLog)
  return useQuery({
    queryKey: timeKeys.active(userId ?? 'anon'),
    queryFn: async () => {
      const active = await fetchActiveTimer(userId!)
      hydrate(active)
      return active
    },
    enabled: Boolean(userId),
  })
}

export function useTimeLogs(filters?: { from?: string; to?: string; userId?: string }) {
  return useQuery({
    queryKey: timeKeys.logs(filters),
    queryFn: () => fetchTimeLogs(filters),
  })
}

export function useTaskTimeSummary(taskId: string | null | undefined) {
  return useQuery({
    queryKey: timeKeys.taskSummary(taskId ?? 'none'),
    queryFn: () => fetchTaskTimeSummary(taskId!),
    enabled: Boolean(taskId),
  })
}

export function useStartTimer() {
  const qc = useQueryClient()
  const { activeTimer, setActiveTimer, setSyncing } = useTimerStore()

  return useMutation({
    mutationFn: async (input: {
      taskId: string
      taskTitle: string
      userId: string
      note?: string
    }) => startTaskTimer(input),
    onMutate: async (input) => {
      const previous = activeTimer
      setSyncing(true)
      setActiveTimer({
        id: `optimistic-${Date.now()}`,
        task_id: input.taskId,
        task_title: input.taskTitle,
        user_id: input.userId,
        started_at: new Date().toISOString(),
        note: input.note ?? null,
      })
      return { previous }
    },
    onSuccess: (log, input) => {
      setSyncing(false)
      setActiveTimer({
        id: log.id,
        task_id: log.task_id,
        task_title: log.task?.title ?? input.taskTitle,
        user_id: log.user_id,
        started_at: log.started_at,
        note: log.note,
      })
      qc.invalidateQueries({ queryKey: timeKeys.active(input.userId) })
      qc.invalidateQueries({ queryKey: timeKeys.taskSummary(input.taskId) })
      qc.invalidateQueries({ queryKey: timeKeys.all })
      toast.success(`Timer started on "${input.taskTitle}"`)
    },
    onError: (err: Error, _input, ctx) => {
      setSyncing(false)
      setActiveTimer(ctx?.previous ?? null)
      toast.error(err.message || 'Could not start timer')
    },
  })
}

export function useStopTimer() {
  const qc = useQueryClient()
  const { activeTimer, setActiveTimer, setSyncing } = useTimerStore()

  return useMutation({
    mutationFn: stopTaskTimer,
    onMutate: async () => {
      const previous = activeTimer
      setSyncing(true)
      setActiveTimer(null)
      return { previous }
    },
    onSuccess: (stopped) => {
      setSyncing(false)
      setActiveTimer(null)
      qc.invalidateQueries({ queryKey: timeKeys.active(stopped.user_id) })
      qc.invalidateQueries({ queryKey: timeKeys.taskSummary(stopped.task_id) })
      qc.invalidateQueries({ queryKey: timeKeys.all })
      qc.invalidateQueries({ queryKey: ['departments', 'stats'] })
      qc.invalidateQueries({ queryKey: ['users', 'stats'] })
      toast.success(
        stopped.duration_minutes !== null
          ? `Logged ${Math.round(stopped.duration_minutes)} min`
          : 'Timer stopped',
      )
    },
    onError: (err: Error, _input, ctx) => {
      setSyncing(false)
      setActiveTimer(ctx?.previous ?? null)
      toast.error(err.message || 'Could not stop timer')
    },
  })
}
