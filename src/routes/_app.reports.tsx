import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/reports')({
  component: () => null, // Rendered persistently inside AppShell <Activity>
})
