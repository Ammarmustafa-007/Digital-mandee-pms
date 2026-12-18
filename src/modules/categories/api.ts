import { supabase } from '@/lib/supabase'
import type { TaskCategory } from '@/types/pms'

export async function fetchCategories(): Promise<TaskCategory[]> {
  const { data, error } = await supabase
    .from('task_categories')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function createCategory(input: {
  name: string
  color: string
  icon: string
}): Promise<TaskCategory> {
  const { data, error } = await supabase
    .from('task_categories')
    .insert({
      name: input.name.trim(),
      color: input.color,
      icon: input.icon || 'folder',
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function updateCategory(
  id: string,
  input: { name: string; color: string; icon: string },
): Promise<TaskCategory> {
  const { data, error } = await supabase
    .from('task_categories')
    .update({
      name: input.name.trim(),
      color: input.color,
      icon: input.icon || 'folder',
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.from('task_categories').delete().eq('id', id)
  if (error) throw error
}
