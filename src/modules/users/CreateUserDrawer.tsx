import * as React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { z } from 'zod'
import { ShieldAlert, X } from 'lucide-react'
import { useDepartments } from '@/modules/departments/queries'
import { DepartmentMultiSelect } from '@/modules/departments/components/DepartmentMultiSelect'
import { useAdminCreateUser, useAdminUpdateUser, useUsers } from './queries'
import { getDepartmentIds } from '@/lib/permissions'
import type { Profile, UserRole } from '@/types/pms'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/primitives'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const baseSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required'),
  role: z.enum(['admin', 'hod', 'tl', 'junior']),
  department_ids: z.array(z.string()),
  reports_to: z.string(),
})

const createSchema = baseSchema.extend({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

/**
 * Admin drawer to create a user, or edit one when `user` is passed.
 * Supports assigning a person to several departments (e.g. an HOD leading 2–3 teams).
 */
export function CreateUserDrawer({
  open,
  onClose,
  user,
}: {
  open: boolean
  onClose: () => void
  user?: Profile | null
}) {
  const prefersReduced = useReducedMotion()
  const { data: departments = [] } = useDepartments()
  const { data: users = [] } = useUsers()
  const createUser = useAdminCreateUser()
  const updateUser = useAdminUpdateUser()
  const isEdit = Boolean(user)

  const [fullName, setFullName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [role, setRole] = React.useState<UserRole>('junior')
  const [departmentIds, setDepartmentIds] = React.useState<string[]>([])
  const [reportsTo, setReportsTo] = React.useState<string>('')
  const [errMsg, setErrMsg] = React.useState<string | null>(null)

  // Load the user being edited (or reset for a fresh create) whenever the drawer opens
  React.useEffect(() => {
    if (!open) return
    setErrMsg(null)
    setPassword('')
    setFullName(user?.full_name ?? '')
    setEmail(user?.email ?? '')
    setRole(user?.role ?? 'junior')
    setDepartmentIds(getDepartmentIds(user))
    setReportsTo(user?.reports_to ?? '')
  }, [open, user])

  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[data-radix-popper-content-wrapper]')) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const managerCandidates = React.useMemo(() => {
    const picked = new Set(departmentIds)
    return users.filter(
      (u) =>
        u.id !== user?.id &&
        u.is_active &&
        (u.role === 'admin' || u.role === 'hod' || u.role === 'tl') &&
        (picked.size === 0 ||
          u.role === 'admin' ||
          getDepartmentIds(u).some((id) => picked.has(id))),
    )
  }, [users, departmentIds, user?.id])

  const pending = createUser.isPending || updateUser.isPending

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrMsg(null)

    const common = {
      full_name: fullName,
      role,
      department_ids: departmentIds,
      reports_to: reportsTo,
    }
    const parsed = isEdit
      ? baseSchema.safeParse(common)
      : createSchema.safeParse({ ...common, email, password })
    if (!parsed.success) {
      setErrMsg(parsed.error.issues[0]?.message ?? 'Invalid input')
      return
    }
    if (role !== 'admin' && departmentIds.length === 0) {
      setErrMsg('Select at least one department')
      return
    }

    try {
      if (isEdit && user) {
        await updateUser.mutateAsync({
          user_id: user.id,
          full_name: fullName.trim(),
          role,
          department_ids: departmentIds,
          reports_to: reportsTo || null,
        })
      } else {
        await createUser.mutateAsync({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role,
          department_ids: departmentIds,
          reports_to: reportsTo || null,
        })
      }
      onClose()
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Something went wrong')
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            animate={prefersReduced ? { opacity: 1 } : { x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-drawer-title"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 id="user-drawer-title" className="font-display text-lg font-bold">
                  {isEdit ? 'Edit Team Member' : 'Add Team Member'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {isEdit
                    ? user?.email
                    : 'Creates the sign-in account and profile in one step.'}
                </p>
              </div>
              <Button type="button" size="icon-sm" variant="ghost" onClick={onClose} aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cu-name">Full Name</Label>
                <Input
                  id="cu-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ayesha Khan"
                  required
                />
              </div>

              {!isEdit && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="cu-email">Work Email</Label>
                    <Input
                      id="cu-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ayesha@digitalmandee.com"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cu-password">Temporary Password (min 8 chars)</Label>
                    <Input
                      id="cu-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Strong password"
                      minLength={8}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select value={role} onValueChange={(v) => setRole(v as UserRole)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="hod">HOD</SelectItem>
                    <SelectItem value="tl">Team Lead</SelectItem>
                    <SelectItem value="junior">Junior</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>
                  Departments
                  {role === 'admin' && (
                    <span className="ml-1 font-normal text-muted-foreground">(optional for Admin)</span>
                  )}
                </Label>
                <DepartmentMultiSelect
                  departments={departments}
                  value={departmentIds}
                  onChange={setDepartmentIds}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Reports To (Optional)</Label>
                <Select
                  value={reportsTo || 'none'}
                  onValueChange={(v) => setReportsTo(v === 'none' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Direct manager" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {managerCandidates.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.full_name} ({m.role.toUpperCase()})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {errMsg && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{errMsg}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending
                    ? isEdit
                      ? 'Saving...'
                      : 'Creating...'
                    : isEdit
                      ? 'Save Changes'
                      : 'Create User'}
                </Button>
              </div>
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
