import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { createCategory, deleteCategory, fetchCategories, updateCategory } from './api'

export const categoryKeys = {
  all: ['categories'] as const,
  list: () => [...categoryKeys.all, 'list'] as const,
}

export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.list(),
    queryFn: fetchCategories,
  })
}

export function useCreateCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createCategory,
    onSuccess: (cat) => {
      qc.invalidateQueries({ queryKey: categoryKeys.all })
      toast.success(`Category "${cat.name}" created`)
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useUpdateCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...rest
    }: {
      id: string
      name: string
      color: string
      icon: string
    }) => updateCategory(id, rest),
    onSuccess: (cat) => {
      qc.invalidateQueries({ queryKey: categoryKeys.all })
      toast.success(`Category "${cat.name}" updated`)
    },
    onError: (err: Error) => toast.error(err.message),
  })
}

export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: categoryKeys.all })
      toast.success('Category deleted')
    },
    onError: (err: Error) => toast.error(err.message),
  })
}
