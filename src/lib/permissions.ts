import type { Profile, Task, UserRole } from '@/types/pms'

const ROLE_RANK: Record<UserRole, number> = {
  admin: 4,
  hod: 3,
  tl: 2,
  junior: 1,
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  hod: 'Head of Dept',
  tl: 'Team Lead',
  junior: 'Junior',
}

export const ROLE_COLORS: Record<UserRole, string> = {
  admin: '#F1582E',
  hod: '#8B5CF6',
  tl: '#19A89D',
  junior: '#0EA5E9',
}

export function getRoleRank(role: UserRole): number {
  return ROLE_RANK[role] ?? 0
}

/** All departments of a person (falls back to the legacy single column). */
export function getDepartmentIds(
  p: Pick<Profile, 'department_id' | 'department_ids'> | null | undefined,
): string[] {
  if (!p) return []
  if (p.department_ids?.length) return p.department_ids
  return p.department_id ? [p.department_id] : []
}

export function sharesDepartment(
  a: Pick<Profile, 'department_id' | 'department_ids'> | null | undefined,
  b: Pick<Profile, 'department_id' | 'department_ids'> | null | undefined,
): boolean {
  const bIds = new Set(getDepartmentIds(b))
  return getDepartmentIds(a).some((id) => bIds.has(id))
}

/**
 * Mirrors PostgreSQL `public.can_assign(target)`:
 * - Admin: anyone active in any department
 * - HOD: TL & Junior sharing any of their departments, plus self
 * - TL: Junior sharing any of their departments, plus self (never HOD)
 * - Junior: nobody
 */
export function canAssignTarget(
  actor: Profile | null | undefined,
  target: Profile | null | undefined,
): boolean {
  if (!actor || !target || !actor.is_active || !target.is_active) return false
  if (actor.role === 'admin') return true
  if (actor.role === 'junior') return false
  if (actor.id === target.id) return true
  if (!sharesDepartment(actor, target)) return false
  return getRoleRank(actor.role) > getRoleRank(target.role)
}

export function canCreateTask(actor: Profile | null | undefined): boolean {
  if (!actor || !actor.is_active) return false
  return actor.role === 'admin' || actor.role === 'hod' || actor.role === 'tl'
}

export function canManageTask(
  actor: Profile | null | undefined,
  task: Pick<Task, 'created_by' | 'owner_id' | 'department_id'> | null | undefined,
): boolean {
  if (!actor || !actor.is_active || !task) return false
  if (actor.role === 'admin') return true
  if (task.created_by === actor.id || task.owner_id === actor.id) return true
  if (
    actor.role === 'hod' &&
    task.department_id &&
    getDepartmentIds(actor).includes(task.department_id)
  ) {
    return true
  }
  return false
}

export function canDeleteTask(
  actor: Profile | null | undefined,
  task: Pick<Task, 'created_by'> | null | undefined,
): boolean {
  if (!actor || !actor.is_active || !task) return false
  return actor.role === 'admin' || task.created_by === actor.id
}

export function canAccessAdminModules(actor: Profile | null | undefined): boolean {
  return Boolean(actor?.is_active && actor.role === 'admin')
}

export function canAccessReports(actor: Profile | null | undefined): boolean {
  return Boolean(actor?.is_active && (actor.role === 'admin' || actor.role === 'hod'))
}

export function canAccessUsers(actor: Profile | null | undefined): boolean {
  return Boolean(
    actor?.is_active &&
      (actor.role === 'admin' || actor.role === 'hod' || actor.role === 'tl'),
  )
}
