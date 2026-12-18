import { createFileRoute } from '@tanstack/react-router'
import { useAuth } from '@/modules/auth/AuthContext'
import { canAccessUsers } from '@/lib/permissions'
import { UserDetailPage } from '@/modules/users/UserDetailPage'

export const Route = createFileRoute('/_app/users/$userId')({
  component: UserDetailRoute,
})

function UserDetailRoute() {
  const { userId } = Route.useParams()
  const { profile } = useAuth()
  if (!canAccessUsers(profile)) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        Access restricted to Team Leads, HODs, and Admins.
      </div>
    )
  }
  return <UserDetailPage userId={userId} />
}
