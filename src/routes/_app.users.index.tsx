import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/users/')({
  component: () => null, // Rendered persistently inside AppShell <Activity>
  beforeLoad: () => {
    // Role guard also enforced inside AppShell & Supabase RLS
    void redirect
  },
})
