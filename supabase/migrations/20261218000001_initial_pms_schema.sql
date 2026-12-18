-- Digital Mandee PMS — Initial Schema, Hierarchy RLS, Triggers, Views & Realtime
-- Follows Supabase & PostgreSQL best practices:
-- - Explicit schema/table grants for authenticated (revoked from anon)
-- - security_invoker = true on all views
-- - security definer helper functions with set search_path = '' and auth.uid() checks
-- - Wrapped (select auth.uid()) in RLS policies for initPlan caching
-- - Full FK indexes, partial indexes, and unique partial active-timer constraint

-- Ensure extensions schema is available
create extension if not exists "pgcrypto" with schema extensions;

-- ============================================================================
-- 1. CORE TABLES
-- ============================================================================

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#19A89D',
  created_at timestamptz not null default now()
);

create table public.task_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#F1582E',
  icon text not null default 'folder',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null check (role in ('admin', 'hod', 'tl', 'junior')),
  department_id uuid references public.departments(id) on delete set null,
  reports_to uuid references public.profiles(id) on delete set null,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category_id uuid references public.task_categories(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'in_review', 'done')),
  start_date timestamptz,
  due_at timestamptz,
  completed_at timestamptz,
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.task_assignees (
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  assigned_by uuid not null references public.profiles(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  primary key (task_id, user_id)
);

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  text text not null,
  is_done boolean not null default false,
  done_by uuid references public.profiles(id) on delete set null,
  done_at timestamptz,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.time_logs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_minutes numeric(10, 2) check (duration_minutes is null or duration_minutes >= 0),
  note text,
  created_at timestamptz not null default now(),
  constraint time_logs_valid_range check (ended_at is null or ended_at >= started_at)
);

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create table public.task_activity (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  task_id uuid references public.tasks(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  title text not null default '',
  body text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES (FKs, Composite, Partial, and Unique Timer Constraint)
-- ============================================================================

create index profiles_department_id_idx on public.profiles (department_id);
create index profiles_reports_to_idx on public.profiles (reports_to);
create index profiles_active_dept_role_idx on public.profiles (department_id, role) where is_active = true;

create index tasks_department_status_due_idx on public.tasks (department_id, status, due_at);
create index tasks_created_by_idx on public.tasks (created_by);
create index tasks_owner_id_idx on public.tasks (owner_id);
create index tasks_category_id_idx on public.tasks (category_id);
create index tasks_active_due_idx on public.tasks (due_at) where status <> 'done';
create index tasks_completed_at_idx on public.tasks (completed_at desc) where status = 'done';
create index tasks_updated_at_idx on public.tasks (updated_at desc);

create index task_assignees_user_task_idx on public.task_assignees (user_id, task_id);
create index task_assignees_assigned_by_idx on public.task_assignees (assigned_by);

create index checklist_items_task_pos_idx on public.checklist_items (task_id, position, created_at);
create index checklist_items_done_by_idx on public.checklist_items (done_by);

-- Enforce single running timer per user at database level
create unique index time_logs_one_active_per_user_idx on public.time_logs (user_id) where ended_at is null;
create index time_logs_task_user_idx on public.time_logs (task_id, user_id);
create index time_logs_user_started_idx on public.time_logs (user_id, started_at desc);

create index task_comments_task_created_idx on public.task_comments (task_id, created_at asc);
create index task_comments_user_id_idx on public.task_comments (user_id);

create index task_activity_task_created_idx on public.task_activity (task_id, created_at desc);
create index task_activity_actor_id_idx on public.task_activity (actor_id);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id, created_at desc) where is_read = false;
create index notifications_task_id_idx on public.notifications (task_id);

-- ============================================================================
-- 3. HELPER FUNCTIONS (Hierarchy, Role, Visibility)
-- ============================================================================

create or replace function public.role_rank(p_role text)
returns integer
language sql
immutable
security invoker
set search_path = ''
as $$
  select case p_role
    when 'admin' then 4
    when 'hod' then 3
    when 'tl' then 2
    when 'junior' then 1
    else 0
  end;
$$;

create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
  limit 1;
$$;

create or replace function public.my_department()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.department_id
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
  limit 1;
$$;

-- Hierarchy rule:
-- Admin: anyone active in any department
-- HOD: same-dept TL & Junior, plus self
-- TL: same-dept Junior, plus self (NOT HOD)
-- Junior: nobody
create or replace function public.can_assign(target uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := (select auth.uid());
  v_caller public.profiles%rowtype;
  v_target public.profiles%rowtype;
begin
  if v_caller_id is null or target is null then
    return false;
  end if;

  select * into v_caller
  from public.profiles
  where id = v_caller_id and is_active = true;

  if not found then
    return false;
  end if;

  select * into v_target
  from public.profiles
  where id = target and is_active = true;

  if not found then
    return false;
  end if;

  if v_caller.role = 'admin' then
    return true;
  end if;

  if v_caller.role = 'junior' then
    return false;
  end if;

  -- HOD and TL can self-assign
  if target = v_caller_id then
    return true;
  end if;

  if v_caller.department_id is null or v_caller.department_id <> v_target.department_id then
    return false;
  end if;

  return public.role_rank(v_caller.role) > public.role_rank(v_target.role);
end;
$$;

create or replace function public.can_view_task(p_task_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_dept uuid;
  v_task public.tasks%rowtype;
begin
  if v_uid is null or p_task_id is null then
    return false;
  end if;

  select p.role, p.department_id
  into v_role, v_dept
  from public.profiles p
  where p.id = v_uid and p.is_active = true;

  if not found then
    return false;
  end if;

  if v_role = 'admin' then
    return true;
  end if;

  select * into v_task
  from public.tasks t
  where t.id = p_task_id;

  if not found then
    return false;
  end if;

  if v_task.created_by = v_uid or v_task.owner_id = v_uid then
    return true;
  end if;

  if exists (
    select 1 from public.task_assignees ta
    where ta.task_id = p_task_id and ta.user_id = v_uid
  ) then
    return true;
  end if;

  if v_role = 'hod' then
    return v_dept is not null and v_task.department_id = v_dept;
  end if;

  if v_role = 'tl' then
    return v_dept is not null
      and v_task.department_id = v_dept
      and (
        exists (
          select 1 from public.profiles op
          where op.id = v_task.owner_id
            and (
              op.reports_to = v_uid
              or (op.role = 'junior' and op.department_id = v_dept and op.reports_to is null)
            )
        )
        or exists (
          select 1 from public.task_assignees ta
          join public.profiles ap on ap.id = ta.user_id
          where ta.task_id = p_task_id
            and (
              ap.reports_to = v_uid
              or (ap.role = 'junior' and ap.department_id = v_dept and ap.reports_to is null)
            )
        )
      );
  end if;

  return false;
end;
$$;

create or replace function public.can_manage_task(p_task_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_dept uuid;
  v_task public.tasks%rowtype;
begin
  if v_uid is null or p_task_id is null then
    return false;
  end if;

  select p.role, p.department_id
  into v_role, v_dept
  from public.profiles p
  where p.id = v_uid and p.is_active = true;

  if not found then
    return false;
  end if;

  if v_role = 'admin' then
    return true;
  end if;

  select * into v_task
  from public.tasks t
  where t.id = p_task_id;

  if not found then
    return false;
  end if;

  if v_task.created_by = v_uid or v_task.owner_id = v_uid then
    return true;
  end if;

  if v_role = 'hod' and v_dept is not null and v_task.department_id = v_dept then
    return true;
  end if;

  return false;
end;
$$;

create or replace function public.is_task_assignee(p_task_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.task_assignees ta
    where ta.task_id = p_task_id
      and ta.user_id = (select auth.uid())
  );
$$;

-- Safe task collaborator lookup (so juniors see names/avatars of teammates on their tasks without exposing full profiles table)
create or replace function public.get_task_people(p_task_id uuid)
returns table (
  id uuid,
  full_name text,
  role text,
  department_id uuid,
  avatar_url text,
  is_active boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct p.id, p.full_name, p.role, p.department_id, p.avatar_url, p.is_active
  from public.profiles p
  where public.can_view_task(p_task_id)
    and (
      p.id in (
        select t.created_by from public.tasks t where t.id = p_task_id
        union
        select t.owner_id from public.tasks t where t.id = p_task_id
        union
        select ta.user_id from public.task_assignees ta where ta.task_id = p_task_id
        union
        select ta.assigned_by from public.task_assignees ta where ta.task_id = p_task_id
        union
        select tc.user_id from public.task_comments tc where tc.task_id = p_task_id
        union
        select ci.done_by from public.checklist_items ci where ci.task_id = p_task_id and ci.done_by is not null
        union
        select act.actor_id from public.task_activity act where act.task_id = p_task_id and act.actor_id is not null
      )
    );
$$;

-- Safe per-person aggregated time summary for any visible task
create or replace function public.get_task_time_summary(p_task_id uuid)
returns table (
  user_id uuid,
  full_name text,
  avatar_url text,
  role text,
  total_minutes numeric,
  sessions_count bigint,
  active_started_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    tl.user_id,
    p.full_name,
    p.avatar_url,
    p.role,
    coalesce(sum(tl.duration_minutes), 0)::numeric as total_minutes,
    count(*)::bigint as sessions_count,
    max(case when tl.ended_at is null then tl.started_at else null end) as active_started_at
  from public.time_logs tl
  join public.profiles p on p.id = tl.user_id
  where tl.task_id = p_task_id
    and public.can_view_task(p_task_id)
  group by tl.user_id, p.full_name, p.avatar_url, p.role
  order by total_minutes desc;
$$;

-- Safe assignable targets helper for UI forms (mirrors can_assign exactly)
create or replace function public.get_assignable_profiles()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  department_id uuid,
  reports_to uuid,
  avatar_url text,
  is_active boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.full_name,
    p.email,
    p.role,
    p.department_id,
    p.reports_to,
    p.avatar_url,
    p.is_active
  from public.profiles p
  where p.is_active = true
    and public.can_assign(p.id)
  order by public.role_rank(p.role) desc, p.full_name asc;
$$;

-- ============================================================================
-- 4. TRIGGERS (Validation, Timestamps, Auto-Activity, Notifications)
-- ============================================================================

create or replace function public.handle_profiles_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.handle_profiles_updated_at();

create or replace function public.handle_tasks_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_dept uuid;
begin
  if tg_op = 'INSERT' then
    if new.status = 'done' then
      new.completed_at := coalesce(new.completed_at, now());
    else
      new.completed_at := null;
    end if;
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := now();
    return new;
  end if;

  -- On UPDATE: enforce assignee-only restriction if not admin / creator / owner / dept HOD
  if v_uid is not null then
    select role, department_id into v_role, v_dept from public.profiles where id = v_uid;
    if coalesce(v_role, '') <> 'admin'
       and old.created_by <> v_uid
       and old.owner_id <> v_uid
       and not (v_role = 'hod' and old.department_id is not null and old.department_id = v_dept)
    then
      if new.title is distinct from old.title
         or new.description is distinct from old.description
         or new.category_id is distinct from old.category_id
         or new.department_id is distinct from old.department_id
         or new.created_by is distinct from old.created_by
         or new.owner_id is distinct from old.owner_id
         or new.priority is distinct from old.priority
         or new.start_date is distinct from old.start_date
         or new.due_at is distinct from old.due_at
         or new.estimated_minutes is distinct from old.estimated_minutes
      then
        raise exception 'Assignees can only update task status';
      end if;
    end if;
  end if;

  if new.status = 'done' and old.status is distinct from 'done' then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_tasks_before_write
  before insert or update on public.tasks
  for each row
  execute function public.handle_tasks_before_write();

create or replace function public.handle_tasks_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := coalesce((select auth.uid()), new.created_by);
  v_recipient uuid;
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.id,
      v_actor,
      'task_created',
      jsonb_build_object('title', new.title, 'status', new.status, 'priority', new.priority)
    );
    return new;
  end if;

  if old.status is distinct from new.status then
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.id,
      v_actor,
      'status_changed',
      jsonb_build_object('from', old.status, 'to', new.status)
    );

    if new.status in ('in_review', 'done') then
      for v_recipient in
        select distinct u_id from (
          select new.created_by as u_id
          union
          select new.owner_id as u_id
          union
          select ta.user_id as u_id from public.task_assignees ta where ta.task_id = new.id
        ) recipients
        where u_id is not null and u_id <> v_actor
      loop
        insert into public.notifications (user_id, type, task_id, actor_id, title, body)
        values (
          v_recipient,
          case when new.status = 'done' then 'task_completed' else 'task_in_review' end,
          new.id,
          v_actor,
          case when new.status = 'done' then 'Task marked Done' else 'Task ready for Review' end,
          new.title
        );
      end loop;
    end if;
  end if;

  if old.priority is distinct from new.priority then
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.id,
      v_actor,
      'priority_changed',
      jsonb_build_object('from', old.priority, 'to', new.priority)
    );
  end if;

  if old.due_at is distinct from new.due_at then
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.id,
      v_actor,
      'due_date_changed',
      jsonb_build_object('from', old.due_at, 'to', new.due_at)
    );
  end if;

  if old.owner_id is distinct from new.owner_id then
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.id,
      v_actor,
      'owner_changed',
      jsonb_build_object('from', old.owner_id, 'to', new.owner_id)
    );
  end if;

  return new;
end;
$$;

create trigger trg_tasks_after_write
  after insert or update on public.tasks
  for each row
  execute function public.handle_tasks_after_write();

create or replace function public.handle_task_assignees_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_title text;
begin
  if tg_op = 'INSERT' then
    v_actor := coalesce((select auth.uid()), new.assigned_by);
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.task_id,
      v_actor,
      'assignee_added',
      jsonb_build_object('user_id', new.user_id)
    );

    if new.user_id <> v_actor then
      select title into v_title from public.tasks where id = new.task_id;
      insert into public.notifications (user_id, type, task_id, actor_id, title, body)
      values (
        new.user_id,
        'task_assigned',
        new.task_id,
        v_actor,
        'New task assigned',
        coalesce(v_title, 'Task assignment')
      );
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    v_actor := coalesce((select auth.uid()), old.assigned_by);
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      old.task_id,
      v_actor,
      'assignee_removed',
      jsonb_build_object('user_id', old.user_id)
    );
    return old;
  end if;

  return null;
end;
$$;

create trigger trg_task_assignees_after_write
  after insert or delete on public.task_assignees
  for each row
  execute function public.handle_task_assignees_after_write();

create or replace function public.handle_checklist_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is not null and not public.can_manage_task(old.task_id) then
    if new.text is distinct from old.text
       or new.task_id is distinct from old.task_id
       or new.position is distinct from old.position
    then
      raise exception 'Assignees can only toggle checklist completion';
    end if;
  end if;

  if new.is_done = true and old.is_done = false then
    new.done_by := coalesce(v_uid, new.done_by);
    new.done_at := coalesce(new.done_at, now());
  elsif new.is_done = false and old.is_done = true then
    new.done_by := null;
    new.done_at := null;
  end if;

  return new;
end;
$$;

create trigger trg_checklist_before_update
  before update on public.checklist_items
  for each row
  execute function public.handle_checklist_before_update();

create or replace function public.handle_checklist_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.task_id,
      v_actor,
      'checklist_added',
      jsonb_build_object('item_id', new.id, 'text', new.text)
    );
    return new;
  end if;

  if tg_op = 'UPDATE' and old.is_done is distinct from new.is_done then
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.task_id,
      coalesce(v_actor, new.done_by),
      'checklist_toggled',
      jsonb_build_object('item_id', new.id, 'text', new.text, 'is_done', new.is_done)
    );
  end if;

  return new;
end;
$$;

create trigger trg_checklist_after_write
  after insert or update on public.checklist_items
  for each row
  execute function public.handle_checklist_after_write();

create or replace function public.handle_task_comments_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_recipient uuid;
begin
  insert into public.task_activity (task_id, actor_id, action, meta)
  values (
    new.task_id,
    new.user_id,
    'comment_added',
    jsonb_build_object('comment_id', new.id, 'preview', left(new.body, 140))
  );

  select title into v_title from public.tasks where id = new.task_id;

  for v_recipient in
    select distinct u_id from (
      select t.created_by as u_id from public.tasks t where t.id = new.task_id
      union
      select t.owner_id as u_id from public.tasks t where t.id = new.task_id
      union
      select ta.user_id as u_id from public.task_assignees ta where ta.task_id = new.task_id
    ) recipients
    where u_id is not null and u_id <> new.user_id
  loop
    insert into public.notifications (user_id, type, task_id, actor_id, title, body)
    values (
      v_recipient,
      'comment_added',
      new.task_id,
      new.user_id,
      coalesce(v_title, 'New comment on task'),
      left(new.body, 140)
    );
  end loop;

  return new;
end;
$$;

create trigger trg_task_comments_after_insert
  after insert on public.task_comments
  for each row
  execute function public.handle_task_comments_after_insert();

create or replace function public.handle_time_logs_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ended_at is not null then
    new.duration_minutes := greatest(
      0,
      round(extract(epoch from (new.ended_at - new.started_at)) / 60.0, 2)
    );
  else
    new.duration_minutes := null;
  end if;
  return new;
end;
$$;

create trigger trg_time_logs_before_write
  before insert or update on public.time_logs
  for each row
  execute function public.handle_time_logs_before_write();

create or replace function public.handle_time_logs_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' and new.ended_at is not null)
     or (tg_op = 'UPDATE' and old.ended_at is null and new.ended_at is not null)
  then
    insert into public.task_activity (task_id, actor_id, action, meta)
    values (
      new.task_id,
      new.user_id,
      'time_logged',
      jsonb_build_object('duration_minutes', new.duration_minutes, 'note', new.note)
    );
  end if;
  return new;
end;
$$;

create trigger trg_time_logs_after_write
  after insert or update on public.time_logs
  for each row
  execute function public.handle_time_logs_after_write();

-- ============================================================================
-- 5. REPORTING VIEWS (WITH security_invoker = true)
-- ============================================================================

create or replace view public.v_task_time
with (security_invoker = true) as
select
  tl.task_id,
  tl.user_id,
  coalesce(sum(tl.duration_minutes), 0)::numeric(12, 2) as total_minutes,
  count(*)::bigint as sessions_count,
  max(case when tl.ended_at is null then tl.started_at else null end) as active_started_at
from public.time_logs tl
group by tl.task_id, tl.user_id;

create or replace view public.v_user_stats
with (security_invoker = true) as
with user_tasks as (
  select distinct
    p.id as user_id,
    t.id as task_id,
    t.status,
    t.due_at,
    t.completed_at
  from public.profiles p
  join public.tasks t on (
    t.owner_id = p.id
    or exists (
      select 1 from public.task_assignees ta
      where ta.task_id = t.id and ta.user_id = p.id
    )
  )
),
user_time as (
  select
    tl.user_id,
    coalesce(sum(tl.duration_minutes), 0)::numeric(12, 2) as total_minutes
  from public.time_logs tl
  group by tl.user_id
)
select
  p.id as user_id,
  p.full_name,
  p.email,
  p.role,
  p.department_id,
  p.avatar_url,
  p.is_active,
  count(ut.task_id)::bigint as total_tasks,
  count(ut.task_id) filter (where ut.status <> 'done')::bigint as active_tasks,
  count(ut.task_id) filter (where ut.status = 'done')::bigint as completed_tasks,
  count(ut.task_id) filter (
    where ut.status = 'done' and (ut.due_at is null or ut.completed_at <= ut.due_at)
  )::bigint as on_time_tasks,
  count(ut.task_id) filter (
    where ut.status = 'done' and ut.due_at is not null and ut.completed_at > ut.due_at
  )::bigint as late_tasks,
  count(ut.task_id) filter (
    where ut.status <> 'done' and ut.due_at is not null and ut.due_at < now()
  )::bigint as overdue_tasks,
  coalesce(tm.total_minutes, 0)::numeric(12, 2) as total_minutes
from public.profiles p
left join user_tasks ut on ut.user_id = p.id
left join user_time tm on tm.user_id = p.id
group by p.id, p.full_name, p.email, p.role, p.department_id, p.avatar_url, p.is_active, tm.total_minutes;

create or replace view public.v_department_stats
with (security_invoker = true) as
with dept_members as (
  select department_id, count(*) filter (where is_active = true)::bigint as member_count
  from public.profiles
  where department_id is not null
  group by department_id
),
dept_tasks as (
  select
    t.department_id,
    count(*)::bigint as total_tasks,
    count(*) filter (where t.status <> 'done')::bigint as active_tasks,
    count(*) filter (where t.status = 'done')::bigint as completed_tasks,
    count(*) filter (where t.status <> 'done' and t.due_at is not null and t.due_at < now())::bigint as overdue_tasks
  from public.tasks t
  where t.department_id is not null
  group by t.department_id
),
dept_time as (
  select
    t.department_id,
    coalesce(sum(tl.duration_minutes), 0)::numeric(12, 2) as total_minutes
  from public.time_logs tl
  join public.tasks t on t.id = tl.task_id
  where t.department_id is not null
  group by t.department_id
)
select
  d.id as department_id,
  d.name,
  d.color,
  coalesce(dm.member_count, 0)::bigint as member_count,
  coalesce(dt.total_tasks, 0)::bigint as total_tasks,
  coalesce(dt.active_tasks, 0)::bigint as active_tasks,
  coalesce(dt.completed_tasks, 0)::bigint as completed_tasks,
  coalesce(dt.overdue_tasks, 0)::bigint as overdue_tasks,
  coalesce(dtm.total_minutes, 0)::numeric(12, 2) as total_minutes
from public.departments d
left join dept_members dm on dm.department_id = d.id
left join dept_tasks dt on dt.department_id = d.id
left join dept_time dtm on dtm.department_id = d.id;

-- ============================================================================
-- 6. ROW LEVEL SECURITY & POLICIES
-- ============================================================================

alter table public.departments enable row level security;
alter table public.task_categories enable row level security;
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;
alter table public.checklist_items enable row level security;
alter table public.time_logs enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_activity enable row level security;
alter table public.notifications enable row level security;

-- Explicit grants for Data API (tight: revoke anon, grant authenticated)
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.departments to authenticated;
grant select, insert, update, delete on public.task_categories to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, delete on public.task_assignees to authenticated;
grant select, insert, update, delete on public.checklist_items to authenticated;
grant select, insert, update, delete on public.time_logs to authenticated;
grant select, insert, update, delete on public.task_comments to authenticated;
grant select on public.task_activity to authenticated;
grant select, update on public.notifications to authenticated;
grant select on public.v_task_time, public.v_user_stats, public.v_department_stats to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.role_rank(text),
  public.my_role(),
  public.my_department(),
  public.can_assign(uuid),
  public.can_view_task(uuid),
  public.can_manage_task(uuid),
  public.is_task_assignee(uuid),
  public.get_task_people(uuid),
  public.get_task_time_summary(uuid),
  public.get_assignable_profiles()
to authenticated;

-- departments
create policy "departments_select_authenticated"
  on public.departments for select to authenticated
  using (true);

create policy "departments_admin_insert"
  on public.departments for insert to authenticated
  with check (public.my_role() = 'admin');

create policy "departments_admin_update"
  on public.departments for update to authenticated
  using (public.my_role() = 'admin')
  with check (public.my_role() = 'admin');

create policy "departments_admin_delete"
  on public.departments for delete to authenticated
  using (public.my_role() = 'admin');

-- task_categories
create policy "categories_select_authenticated"
  on public.task_categories for select to authenticated
  using (true);

create policy "categories_admin_insert"
  on public.task_categories for insert to authenticated
  with check (public.my_role() = 'admin');

create policy "categories_admin_update"
  on public.task_categories for update to authenticated
  using (public.my_role() = 'admin')
  with check (public.my_role() = 'admin');

create policy "categories_admin_delete"
  on public.task_categories for delete to authenticated
  using (public.my_role() = 'admin');

-- profiles (read: self, admin all, HOD/TL same department; writes strictly via service_role / Edge Function)
create policy "profiles_select_policy"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.my_role() = 'admin'
    or (
      public.my_role() in ('hod', 'tl')
      and department_id is not null
      and department_id = public.my_department()
    )
  );

-- tasks
create policy "tasks_select_policy"
  on public.tasks for select to authenticated
  using (public.can_view_task(id));

create policy "tasks_insert_policy"
  on public.tasks for insert to authenticated
  with check (
    public.my_role() in ('admin', 'hod', 'tl')
    and created_by = (select auth.uid())
    and (
      public.my_role() = 'admin'
      or (department_id is not null and department_id = public.my_department())
    )
  );

create policy "tasks_update_policy"
  on public.tasks for update to authenticated
  using (
    public.can_manage_task(id)
    or public.is_task_assignee(id)
  )
  with check (
    public.can_manage_task(id)
    or public.is_task_assignee(id)
  );

create policy "tasks_delete_policy"
  on public.tasks for delete to authenticated
  using (
    public.my_role() = 'admin'
    or created_by = (select auth.uid())
  );

-- task_assignees (hierarchy lock via public.can_assign)
create policy "task_assignees_select_policy"
  on public.task_assignees for select to authenticated
  using (public.can_view_task(task_id));

create policy "task_assignees_insert_policy"
  on public.task_assignees for insert to authenticated
  with check (
    assigned_by = (select auth.uid())
    and public.can_manage_task(task_id)
    and public.can_assign(user_id)
  );

create policy "task_assignees_delete_policy"
  on public.task_assignees for delete to authenticated
  using (public.can_manage_task(task_id));

-- checklist_items
create policy "checklist_select_policy"
  on public.checklist_items for select to authenticated
  using (public.can_view_task(task_id));

create policy "checklist_insert_policy"
  on public.checklist_items for insert to authenticated
  with check (public.can_manage_task(task_id));

create policy "checklist_update_policy"
  on public.checklist_items for update to authenticated
  using (
    public.can_manage_task(task_id)
    or public.is_task_assignee(task_id)
  )
  with check (
    public.can_manage_task(task_id)
    or public.is_task_assignee(task_id)
  );

create policy "checklist_delete_policy"
  on public.checklist_items for delete to authenticated
  using (public.can_manage_task(task_id));

-- time_logs (write own; read own + admin + HOD own department)
create policy "time_logs_select_policy"
  on public.time_logs for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.my_role() = 'admin'
    or (
      public.my_role() = 'hod'
      and exists (
        select 1 from public.tasks t
        where t.id = time_logs.task_id
          and t.department_id = public.my_department()
      )
    )
  );

create policy "time_logs_insert_policy"
  on public.time_logs for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.can_view_task(task_id)
  );

create policy "time_logs_update_policy"
  on public.time_logs for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "time_logs_delete_policy"
  on public.time_logs for delete to authenticated
  using (
    user_id = (select auth.uid())
    or public.my_role() = 'admin'
  );

-- task_comments
create policy "task_comments_select_policy"
  on public.task_comments for select to authenticated
  using (public.can_view_task(task_id));

create policy "task_comments_insert_policy"
  on public.task_comments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.can_view_task(task_id)
  );

create policy "task_comments_update_policy"
  on public.task_comments for update to authenticated
  using (user_id = (select auth.uid()) or public.my_role() = 'admin')
  with check (user_id = (select auth.uid()) or public.my_role() = 'admin');

create policy "task_comments_delete_policy"
  on public.task_comments for delete to authenticated
  using (user_id = (select auth.uid()) or public.my_role() = 'admin');

-- task_activity (read only for visible tasks; written by triggers)
create policy "task_activity_select_policy"
  on public.task_activity for select to authenticated
  using (public.can_view_task(task_id));

-- notifications (own only)
create policy "notifications_select_policy"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notifications_update_policy"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ============================================================================
-- 7. REALTIME PUBLICATION & REPLICA IDENTITY
-- ============================================================================

alter table public.tasks replica identity full;
alter table public.task_assignees replica identity full;
alter table public.checklist_items replica identity full;
alter table public.time_logs replica identity full;
alter table public.task_comments replica identity full;
alter table public.task_activity replica identity full;
alter table public.notifications replica identity full;

alter publication supabase_realtime add table
  public.tasks,
  public.task_assignees,
  public.checklist_items,
  public.time_logs,
  public.task_comments,
  public.task_activity,
  public.notifications;

-- ============================================================================
-- 8. INITIAL SEED DATA (Departments & Digital Mandee Categories)
-- ============================================================================

insert into public.departments (name, color) values
  ('Creative & Video', '#F1582E'),
  ('Content & Copy', '#19A89D'),
  ('Social Media', '#8B5CF6'),
  ('Performance & Ads', '#0EA5E9'),
  ('Design & Brand', '#EC4899'),
  ('Operations', '#F59E0B')
on conflict (name) do nothing;

insert into public.task_categories (name, color, icon) values
  ('Video Creation', '#F1582E', 'video'),
  ('Content Creation', '#19A89D', 'file-text'),
  ('Social Media Strategy', '#8B5CF6', 'share-2'),
  ('Ad Campaign', '#0EA5E9', 'megaphone'),
  ('Graphic Design', '#EC4899', 'palette'),
  ('Client Reporting', '#10B981', 'bar-chart-3'),
  ('Website & Tech', '#6366F1', 'code-2')
on conflict (name) do nothing;
