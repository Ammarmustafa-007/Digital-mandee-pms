import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/dashboard')({
  component: () => null, // Rendered persistently inside AppShell <Activity>
})
