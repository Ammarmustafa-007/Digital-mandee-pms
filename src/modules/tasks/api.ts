import { supabase } from '@/lib/supabase'
import type {
  ChecklistItem,
  Profile,
  Task,
  TaskActivity,
  TaskComment,
  TaskPriority,
  TaskStatus,
} from '@/types/pms'

const TASK_SELECT = `
  *,
  category:task_categories(*),
  department:departments(*),
  assignees:task_assignees(task_id, user_id, assigned_by, assigned_at),
  checklist_items:checklist_items(id, task_id, text, is_done, done_by, done_at, position, created_at)
`

function normalizeTask(raw: Record<string, unknown>): Task {
  const checklist = Array.isArray(raw.checklist_items)
    ? ([...raw.checklist_items] as ChecklistItem[]).sort(
        (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
      )
    : []

  return {
    ...(raw as unknown as Task),
    checklist_items: checklist,
    assignees: Array.isArray(raw.assignees) ? raw.assignees : [],
  }
}

export async function fetchTasks(): Promise<Task[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select(TASK_SELECT)
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map((row) => normalizeTask(row as Record<string, unknown>))
}

export async function fetchTaskById(taskId: string): Promise<Task | null> {
  const { data, error } = await supabase
    .from('tasks')
    .select(TASK_SELECT)
    .eq('id', taskId)
    .maybeSingle()
  if (error) throw error
  return data ? normalizeTask(data as Record<string, unknown>) : null
}

export async function fetchTaskPeople(taskId: string): Promise<Profile[]> {
  const { data, error } = await supabase.rpc('get_task_people', { p_task_id: taskId })
  if (error) throw error
  return (data ?? []) as Profile[]
}

export async function fetchTaskComments(taskId: string): Promise<TaskComment[]> {
  const { data, error } = await supabase
    .from('task_comments')
    .select('*')
    .eq('task_id', taskId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as TaskComment[]
}

export async function fetchTaskActivity(taskId: string): Promise<TaskActivity[]> {
  const { data, error } = await supabase
    .from('task_activity')
    .select('*')
    .eq('task_id', taskId)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw error
  return (data ?? []) as TaskActivity[]
}

export interface CreateTaskInput {
  title: string
  description: string
  category_id: string | null
  department_id: string | null
  created_by: string
  owner_id: string
  priority: TaskPriority
  status: TaskStatus
  start_date: string | null
  due_at: string | null
  estimated_minutes: number | null
  assignee_ids: string[]
  checklist_texts?: string[]
}

export async function createTaskWithRelations(input: CreateTaskInput): Promise<Task> {
  const { data: created, error } = await supabase
    .from('tasks')
    .insert({
      title: input.title.trim(),
      description: input.description.trim(),
      category_id: input.category_id,
      department_id: input.department_id,
      created_by: input.created_by,
      owner_id: input.owner_id,
      priority: input.priority,
      status: input.status,
      start_date: input.start_date,
      due_at: input.due_at,
      estimated_minutes: input.estimated_minutes,
    })
    .select('*')
    .single()

  if (error || !created) throw error ?? new Error('Failed to create task')

  const uniqueAssignees = Array.from(new Set(input.assignee_ids.filter(Boolean)))
  if (uniqueAssignees.length > 0) {
    const { error: assignErr } = await supabase.from('task_assignees').insert(
      uniqueAssignees.map((uid) => ({
        task_id: created.id,
        user_id: uid,
        assigned_by: input.created_by,
      })),
    )
    if (assignErr) throw assignErr
  }

  const checklistRows = (input.checklist_texts ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .map((text, idx) => ({
      task_id: created.id,
      text,
      position: idx,
    }))

  if (checklistRows.length > 0) {
    const { error: clErr } = await supabase.from('checklist_items').insert(checklistRows)
    if (clErr) throw clErr
  }

  const hydrated = await fetchTaskById(created.id)
  if (!hydrated) throw new Error('Task created but could not be loaded')
  return hydrated
}

export async function updateTaskFields(
  taskId: string,
  updates: Partial<
    Pick<
      Task,
      | 'title'
      | 'description'
      | 'category_id'
      | 'department_id'
      | 'owner_id'
      | 'priority'
      | 'status'
      | 'start_date'
      | 'due_at'
      | 'estimated_minutes'
    >
  >,
): Promise<Task> {
  const { error } = await supabase.from('tasks').update(updates).eq('id', taskId)
  if (error) throw error
  const hydrated = await fetchTaskById(taskId)
  if (!hydrated) throw new Error('Task not found')
  return hydrated
}

export async function deleteTaskById(taskId: string): Promise<void> {
  const { error } = await supabase.from('tasks').delete().eq('id', taskId)
  if (error) throw error
}

export async function addTaskAssignee(input: {
  taskId: string
  userId: string
  assignedBy: string
}): Promise<void> {
  const { error } = await supabase.from('task_assignees').insert({
    task_id: input.taskId,
    user_id: input.userId,
    assigned_by: input.assignedBy,
  })
  if (error) throw error
}

export async function removeTaskAssignee(input: {
  taskId: string
  userId: string
}): Promise<void> {
  const { error } = await supabase
    .from('task_assignees')
    .delete()
    .eq('task_id', input.taskId)
    .eq('user_id', input.userId)
  if (error) throw error
}

export async function addChecklistItem(input: {
  taskId: string
  text: string
  position: number
}): Promise<ChecklistItem> {
  const { data, error } = await supabase
    .from('checklist_items')
    .insert({
      task_id: input.taskId,
      text: input.text.trim(),
      position: input.position,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as ChecklistItem
}

export async function toggleChecklistItem(input: {
  itemId: string
  isDone: boolean
}): Promise<ChecklistItem> {
  const { data, error } = await supabase
    .from('checklist_items')
    .update({ is_done: input.isDone })
    .eq('id', input.itemId)
    .select('*')
    .single()
  if (error) throw error
  return data as ChecklistItem
}

export async function deleteChecklistItem(itemId: string): Promise<void> {
  const { error } = await supabase.from('checklist_items').delete().eq('id', itemId)
  if (error) throw error
}

export async function addTaskComment(input: {
  taskId: string
  userId: string
  body: string
}): Promise<TaskComment> {
  const { data, error } = await supabase
    .from('task_comments')
    .insert({
      task_id: input.taskId,
      user_id: input.userId,
      body: input.body.trim(),
    })
    .select('*')
    .single()
  if (error) throw error
  return data as TaskComment
}
