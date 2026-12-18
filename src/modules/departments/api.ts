import { supabase } from '@/lib/supabase'
import type { Department, DepartmentStatsRow } from '@/types/pms'

export async function fetchDepartments(): Promise<Department[]> {
  const { data, error } = await supabase
    .from('departments')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function fetchDepartmentStats(): Promise<DepartmentStatsRow[]> {
  const { data, error } = await supabase
    .from('v_department_stats')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []).map((row) => ({
    ...row,
    member_count: Number(row.member_count ?? 0),
    total_tasks: Number(row.total_tasks ?? 0),
    active_tasks: Number(row.active_tasks ?? 0),
    completed_tasks: Number(row.completed_tasks ?? 0),
    overdue_tasks: Number(row.overdue_tasks ?? 0),
    total_minutes: Number(row.total_minutes ?? 0),
  }))
}

export async function createDepartment(input: { name: string; color: string }): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .insert({ name: input.name.trim(), color: input.color })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function updateDepartment(
  id: string,
  input: { name: string; color: string },
): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .update({ name: input.name.trim(), color: input.color })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function deleteDepartment(id: string): Promise<void> {
  const { error } = await supabase.from('departments').delete().eq('id', id)
  if (error) throw error
}
