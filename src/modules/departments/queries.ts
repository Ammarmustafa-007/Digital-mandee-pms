import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  createDepartment,
  deleteDepartment,
  fetchDepartments,
  fetchDepartmentStats,
  updateDepartment,
} from './api'

export const departmentKeys = {
  all: ['departments'] as const,
  list: () => [...departmentKeys.all, 'list'] as const,
  stats: () => [...departmentKeys.all, 'stats'] as const,
}

export function useDepartments() {
  return useQuery({
    queryKey: departmentKeys.list(),
    queryFn: fetchDepartments,
  })
}

export function useDepartmentStats() {
  return useQuery({
    queryKey: departmentKeys.stats(),
    queryFn: fetchDepartmentStats,
  })
}

export function useCreateDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createDepartment,
    onSuccess: (dept) => {
      qc.invalidateQueries({ queryKey: departmentKeys.all })
      toast.success(`Department "${dept.name}" created`)
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useUpdateDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...rest }: { id: string; name: string; color: string }) =>
      updateDepartment(id, rest),
    onSuccess: (dept) => {
      qc.invalidateQueries({ queryKey: departmentKeys.all })
      toast.success(`Department "${dept.name}" updated`)
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useDeleteDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteDepartment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: departmentKeys.all })
      toast.success('Department removed')
    },
    onError: (err: Error) => toast.error(err.message),
  })
}
