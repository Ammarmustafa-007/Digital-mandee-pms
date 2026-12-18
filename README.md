# Digital Mandee PMS

Internal Project Management System for **Digital Mandee** built with Vite, React 19, TypeScript, TanStack Router/Query/Table/Virtual/Form, Zustand, Tailwind v4, shadcn/ui, Motion, dnd-kit, Recharts, Sonner, cmdk, and Supabase.

## Key Capabilities
- **Role-based Hierarchy & Security**: Strict PostgreSQL RLS and `can_assign()` hierarchy (`Admin > HOD > Team Lead > Junior`) with department boundaries.
- **Zero-Reload Architecture**: TanStack Query caching (`staleTime` + `gcTime`), React 19 `<Activity>` keep-alive modules, URL-persisted filters, hover prefetching, optimistic updates, and Supabase Realtime cache patching.
- **Task & Kanban Workflows**: Virtualized task tables, drag-and-drop Kanban board, calendar view, morphing slide-over detail drawer, checklists, comments, and automatic activity log triggers.
- **Time Tracking & Reporting**: Single active timer per user enforced in Postgres, persistent header timer pill, department/user performance analytics, and CSV export.

## Setup
1. `cp .env.example .env.local` and fill `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Apply `supabase/migrations/*` (already applied on the linked project).
3. Deploy the Edge Function: `supabase functions deploy admin-create-user` (or via the Supabase MCP).
4. Create the first admin with `supabase/bootstrap_admin.sql`.
5. `npm install && npm run dev`.
