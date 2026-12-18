import { supabase } from '@/lib/supabase'
import type { TaskTimeSummary, TimeLog } from '@/types/pms'

export async function fetchActiveTimer(userId: string): Promise<TimeLog | null> {
  const { data, error } = await supabase
    .from('time_logs')
    .select('*, task:tasks(id, title, department_id, category_id)')
    .eq('user_id', userId)
    .is('ended_at', null)
    .maybeSingle()
  if (error) throw error
  return data as TimeLog | null
}

export async function fetchTimeLogs(filters?: {
  from?: string
  to?: string
  userId?: string
}): Promise<TimeLog[]> {
  let query = supabase
    .from('time_logs')
    .select('*, task:tasks(id, title, department_id, category_id)')
    .order('started_at', { ascending: false })
    .limit(500)

  if (filters?.from) {
    query = query.gte('started_at', filters.from)
  }
  if (filters?.to) {
    query = query.lte('started_at', filters.to)
  }
  if (filters?.userId) {
    query = query.eq('user_id', filters.userId)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []).map((row) => ({
    ...row,
    duration_minutes:
      row.duration_minutes !== null && row.duration_minutes !== undefined
        ? Number(row.duration_minutes)
        : null,
  })) as TimeLog[]
}

export async function fetchTaskTimeSummary(taskId: string): Promise<TaskTimeSummary[]> {
  const { data, error } = await supabase.rpc('get_task_time_summary', {
    p_task_id: taskId,
  })
  if (error) throw error
  return (data ?? []).map((row: Record<string, unknown>) => ({
    user_id: String(row.user_id),
    full_name: String(row.full_name ?? 'Member'),
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    role: (row.role as TaskTimeSummary['role']) ?? 'junior',
    total_minutes: Number(row.total_minutes ?? 0),
    sessions_count: Number(row.sessions_count ?? 0),
    active_started_at: row.active_started_at ? String(row.active_started_at) : null,
  }))
}

export async function startTaskTimer(input: {
  taskId: string
  userId: string
  note?: string
}): Promise<TimeLog> {
  // Stop any currently running timer for this user first (single-active index enforcement)
  const nowIso = new Date().toISOString()
  await supabase
    .from('time_logs')
    .update({ ended_at: nowIso })
    .eq('user_id', input.userId)
    .is('ended_at', null)

  const { data, error } = await supabase
    .from('time_logs')
    .insert({
      task_id: input.taskId,
      user_id: input.userId,
      started_at: nowIso,
      note: input.note?.trim() || null,
    })
    .select('*, task:tasks(id, title, department_id, category_id)')
    .single()

  if (error) throw error
  return data as TimeLog
}

export async function stopTaskTimer(input: {
  timeLogId: string
  note?: string
}): Promise<TimeLog> {
  const nowIso = new Date().toISOString()
  const payload: Record<string, unknown> = { ended_at: nowIso }
  if (input.note !== undefined) {
    payload.note = input.note.trim() || null
  }
  const { data, error } = await supabase
    .from('time_logs')
    .update(payload)
    .eq('id', input.timeLogId)
    .select('*, task:tasks(id, title, department_id, category_id)')
    .single()

  if (error) throw error
  return data as TimeLog
}
