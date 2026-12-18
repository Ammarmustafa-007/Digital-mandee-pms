import { createFileRoute } from '@tanstack/react-router'
import { useAuth } from '@/modules/auth/AuthContext'
import { canAccessAdminModules } from '@/lib/permissions'
import { CategoriesPage } from '@/modules/categories/CategoriesPage'

export const Route = createFileRoute('/_app/categories')({
  component: CategoriesRoute,
})

function CategoriesRoute() {
  const { profile } = useAuth()
  if (!canAccessAdminModules(profile)) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        Only Admins can manage task categories.
      </div>
    )
  }
  return <CategoriesPage />
}
