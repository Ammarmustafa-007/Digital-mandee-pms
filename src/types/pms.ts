export type UserRole = 'admin' | 'hod' | 'tl' | 'junior'
export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface Department {
  id: string
  name: string
  color: string
  created_at: string
}

export interface TaskCategory {
  id: string
  name: string
  color: string
  icon: string
  created_at: string
}

export interface Profile {
  id: string
  full_name: string
  email: string
  role: UserRole
  /** Primary department (= department_ids[0]), kept in sync by a DB trigger */
  department_id: string | null
  /** Every department this person belongs to / leads */
  department_ids: string[]
  reports_to: string | null
  avatar_url: string | null
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface TaskAssignee {
  task_id: string
  user_id: string
  assigned_by: string
  assigned_at: string
  assignee?: Profile | null
  assigner?: Profile | null
}

export interface ChecklistItem {
  id: string
  task_id: string
  text: string
  is_done: boolean
  done_by: string | null
  done_at: string | null
  position: number
  created_at: string
}

export interface Task {
  id: string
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
  completed_at: string | null
  estimated_minutes: number | null
  created_at: string
  updated_at: string
  category?: TaskCategory | null
  department?: Department | null
  creator?: Profile | null
  owner?: Profile | null
  assignees?: TaskAssignee[]
  checklist_items?: ChecklistItem[]
}

export interface TimeLog {
  id: string
  task_id: string
  user_id: string
  started_at: string
  ended_at: string | null
  duration_minutes: number | null
  note: string | null
  created_at: string
  task?: Pick<Task, 'id' | 'title' | 'department_id' | 'category_id'> | null
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'avatar_url' | 'department_id'> | null
}

export interface TaskComment {
  id: string
  task_id: string
  user_id: string
  body: string
  created_at: string
  author?: Profile | null
}

export interface TaskActivity {
  id: string
  task_id: string
  actor_id: string | null
  action: string
  meta: Record<string, unknown>
  created_at: string
  actor?: Profile | null
}

export interface NotificationItem {
  id: string
  user_id: string
  type: string
  task_id: string | null
  actor_id: string | null
  title: string
  body: string
  is_read: boolean
  created_at: string
}

export interface UserStatsRow {
  user_id: string
  full_name: string
  email: string
  role: UserRole
  department_id: string | null
  avatar_url: string | null
  is_active: boolean
  total_tasks: number
  active_tasks: number
  completed_tasks: number
  on_time_tasks: number
  late_tasks: number
  overdue_tasks: number
  total_minutes: number
}

export interface DepartmentStatsRow {
  department_id: string
  name: string
  color: string
  member_count: number
  total_tasks: number
  active_tasks: number
  completed_tasks: number
  overdue_tasks: number
  total_minutes: number
}

export interface TaskTimeSummary {
  user_id: string
  full_name: string
  avatar_url: string | null
  role: UserRole
  total_minutes: number
  sessions_count: number
  active_started_at: string | null
}
