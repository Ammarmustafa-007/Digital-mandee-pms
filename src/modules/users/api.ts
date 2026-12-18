import { supabase } from '@/lib/supabase'
import type { Profile, UserRole, UserStatsRow } from '@/types/pms'

export async function fetchMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function fetchProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('full_name', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function fetchAssignableProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.rpc('get_assignable_profiles')
  if (error) throw error
  return (data ?? []) as Profile[]
}

export async function fetchUserStats(): Promise<UserStatsRow[]> {
  const { data, error } = await supabase
    .from('v_user_stats')
    .select('*')
    .order('completed_tasks', { ascending: false })
  if (error) throw error
  return (data ?? []).map((row) => ({
    ...row,
    total_tasks: Number(row.total_tasks ?? 0),
    active_tasks: Number(row.active_tasks ?? 0),
    completed_tasks: Number(row.completed_tasks ?? 0),
    on_time_tasks: Number(row.on_time_tasks ?? 0),
    late_tasks: Number(row.late_tasks ?? 0),
    overdue_tasks: Number(row.overdue_tasks ?? 0),
    total_minutes: Number(row.total_minutes ?? 0),
  }))
}

async function invokeAdminUserFn(payload: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-create-user', {
    body: payload,
  })
  if (error) {
    throw new Error(error.message || 'Admin user operation failed')
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String(data.error))
  }
  return data
}

export async function adminCreateUser(input: {
  email: string
  password: string
  full_name: string
  role: UserRole
  department_ids: string[]
  reports_to: string | null
}): Promise<Profile> {
  const res = await invokeAdminUserFn({ action: 'create', ...input })
  return res.user as Profile
}

export async function adminUpdateUser(input: {
  user_id: string
  full_name?: string
  role?: UserRole
  department_ids?: string[]
  reports_to?: string | null
  is_active?: boolean
}): Promise<Profile> {
  const res = await invokeAdminUserFn({ action: 'update_user', ...input })
  return res.user as Profile
}

export async function adminResetUserPassword(input: {
  user_id: string
  password: string
}): Promise<void> {
  await invokeAdminUserFn({ action: 'reset_password', ...input })
}
