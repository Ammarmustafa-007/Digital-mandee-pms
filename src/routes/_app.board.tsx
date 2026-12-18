import { createFileRoute } from '@tanstack/react-router'
import { tasksSearchSchema } from './_app.tasks'

export const Route = createFileRoute('/_app/board')({
  validateSearch: (search) => tasksSearchSchema.parse(search),
  component: () => null, // Rendered persistently inside AppShell <Activity>
})
