import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

export const tasksSearchSchema = z.object({
  q: z.string().optional(),
  status: z.enum(['all', 'todo', 'in_progress', 'in_review', 'done']).optional(),
  priority: z.enum(['all', 'low', 'medium', 'high', 'urgent']).optional(),
  departmentId: z.string().optional(),
  categoryId: z.string().optional(),
  scope: z.enum(['all', 'today', 'week', 'overdue', 'done']).optional(),
  view: z.enum(['list', 'board', 'calendar']).optional(),
})

export const Route = createFileRoute('/_app/tasks')({
  validateSearch: (search) => tasksSearchSchema.parse(search),
  component: () => null, // Rendered persistently inside AppShell <Activity>
})
