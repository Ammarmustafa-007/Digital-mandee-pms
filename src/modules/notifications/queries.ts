import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { NotificationItem } from '@/types/pms'
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from './api'

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (userId: string) => [...notificationKeys.all, userId] as const,
}

export function useNotifications(userId: string | undefined) {
  return useQuery({
    queryKey: notificationKeys.list(userId ?? 'anon'),
    queryFn: () => fetchNotifications(userId!),
    enabled: Boolean(userId),
  })
}

export function useMarkNotificationRead(userId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: markNotificationRead,
    onMutate: async (id) => {
      if (!userId) return
      await qc.cancelQueries({ queryKey: notificationKeys.list(userId) })
      const previous = qc.getQueryData<NotificationItem[]>(notificationKeys.list(userId))
      qc.setQueryData<NotificationItem[]>(notificationKeys.list(userId), (old = []) =>
        old.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      )
      return { previous }
    },
    onError: (err: Error, _id, ctx) => {
      if (userId && ctx?.previous) {
        qc.setQueryData(notificationKeys.list(userId), ctx.previous)
      }
      toast.error(err.message)
    },
  })
}

export function useMarkAllNotificationsRead(userId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => markAllNotificationsRead(userId!),
    onMutate: async () => {
      if (!userId) return
      await qc.cancelQueries({ queryKey: notificationKeys.list(userId) })
      const previous = qc.getQueryData<NotificationItem[]>(notificationKeys.list(userId))
      qc.setQueryData<NotificationItem[]>(notificationKeys.list(userId), (old = []) =>
        old.map((n) => ({ ...n, is_read: true })),
      )
      return { previous }
    },
    onError: (err: Error, _vars, ctx) => {
      if (userId && ctx?.previous) {
        qc.setQueryData(notificationKeys.list(userId), ctx.previous)
      }
      toast.error(err.message)
    },
  })
}
