import { createFileRoute } from '@tanstack/react-router'
import { useAuth } from '@/modules/auth/AuthContext'
import { canAccessAdminModules } from '@/lib/permissions'
import { DepartmentsPage } from '@/modules/departments/DepartmentsPage'

export const Route = createFileRoute('/_app/departments')({
  component: DepartmentsRoute,
})

function DepartmentsRoute() {
  const { profile } = useAuth()
  if (!canAccessAdminModules(profile)) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        Only Admins can manage departments.
      </div>
    )
  }
  return <DepartmentsPage />
}
