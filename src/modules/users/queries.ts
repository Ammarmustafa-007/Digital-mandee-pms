import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  adminCreateUser,
  adminResetUserPassword,
  adminUpdateUser,
  fetchAssignableProfiles,
  fetchProfiles,
  fetchUserStats,
} from './api'

export const userKeys = {
  all: ['users'] as const,
  list: () => [...userKeys.all, 'list'] as const,
  assignable: () => [...userKeys.all, 'assignable'] as const,
  stats: () => [...userKeys.all, 'stats'] as const,
}

export function useUsers() {
  return useQuery({
    queryKey: userKeys.list(),
    queryFn: fetchProfiles,
  })
}

export function useAssignableUsers() {
  return useQuery({
    queryKey: userKeys.assignable(),
    queryFn: fetchAssignableProfiles,
  })
}

export function useUserStats() {
  return useQuery({
    queryKey: userKeys.stats(),
    queryFn: fetchUserStats,
  })
}

export function useAdminCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: adminCreateUser,
    onSuccess: (user) => {
      qc.invalidateQueries({ queryKey: userKeys.all })
      toast.success(`User "${user.full_name}" created`)
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useAdminUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: adminUpdateUser,
    onSuccess: (user) => {
      qc.invalidateQueries({ queryKey: userKeys.all })
      toast.success(`Updated ${user.full_name}`)
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useAdminResetPassword() {
  return useMutation({
    mutationFn: adminResetUserPassword,
    onSuccess: () => {
      toast.success('Password reset successfully')
    },
    onError: (err: Error) => toast.error(err.message),
  })
}
