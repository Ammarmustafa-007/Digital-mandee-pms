-- Digital Mandee PMS — a person can belong to (and lead) several departments.
--
-- profiles.department_ids (uuid[]) is the source of truth.
-- profiles.department_id is kept as the "primary" department (= department_ids[1])
-- and is maintained by a trigger, so older code paths keep working.
-- Every "same department" rule becomes "shares at least one department".

-- ============================================================================
-- 1. COLUMN, BACKFILL, INDEX
-- ============================================================================

alter table public.profiles
  add column if not exists department_ids uuid[] not null default '{}';

update public.profiles
set department_ids = array[department_id]
where department_id is not null
  and cardinality(department_ids) = 0;

create index if not exists profiles_department_ids_gin_idx
  on public.profiles using gin (department_ids);

-- ============================================================================
-- 2. KEEP department_id / department_ids IN SYNC + VALIDATE
-- ============================================================================

create or replace function public.handle_profiles_departments()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and new.department_ids is not distinct from old.department_ids
     and new.department_id is distinct from old.department_id
  then
    -- Legacy writer changed only the single department column
    new.department_ids := case
      when new.department_id is null then '{}'::uuid[]
      else array[new.department_id]
    end;
  elsif tg_op = 'INSERT'
     and cardinality(coalesce(new.department_ids, '{}')) = 0
     and new.department_id is not null
  then
    new.department_ids := array[new.department_id];
  end if;

  -- De-duplicate, drop nulls, keep the order the admin ticked them in
  new.department_ids := coalesce(
    (
      select array_agg(d order by first_pos)
      from (
        select d, min(pos) as first_pos
        from unnest(coalesce(new.department_ids, '{}'::uuid[])) with ordinality as u(d, pos)
        where d is not null
        group by d
      ) dedup
    ),
    '{}'::uuid[]
  );

  if exists (
    select 1
    from unnest(new.department_ids) as d
    where not exists (select 1 from public.departments dep where dep.id = d)
  ) then
    raise exception 'One or more departments do not exist';
  end if;

  new.department_id := new.department_ids[1];
  return new;
end;
$$;

drop trigger if exists trg_profiles_departments on public.profiles;
create trigger trg_profiles_departments
  before insert or update of department_id, department_ids on public.profiles
  for each row
  execute function public.handle_profiles_departments();

-- Removing a department strips it from everyone's list (primary is recomputed)
create or replace function public.handle_departments_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set department_ids = array_remove(department_ids, old.id)
  where old.id = any(department_ids);
  return old;
end;
$$;

drop trigger if exists trg_departments_before_delete on public.departments;
create trigger trg_departments_before_delete
  before delete on public.departments
  for each row
  execute function public.handle_departments_before_delete();

-- ============================================================================
-- 3. HELPERS
-- ============================================================================

create or replace function public.my_departments()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.department_ids from public.profiles p
     where p.id = (select auth.uid()) and p.is_active = true
     limit 1),
    '{}'::uuid[]
  );
$$;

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

  select * into v_caller from public.profiles where id = v_caller_id and is_active = true;
  if not found then return false; end if;

  select * into v_target from public.profiles where id = target and is_active = true;
  if not found then return false; end if;

  if v_caller.role = 'admin' then return true; end if;
  if v_caller.role = 'junior' then return false; end if;
  if target = v_caller_id then return true; end if;

  -- Must share at least one department
  if not (v_caller.department_ids && v_target.department_ids) then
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
  v_depts uuid[];
  v_task public.tasks%rowtype;
begin
  if v_uid is null or p_task_id is null then
    return false;
  end if;

  select p.role, p.department_ids into v_role, v_depts
  from public.profiles p
  where p.id = v_uid and p.is_active = true;
  if not found then return false; end if;

  if v_role = 'admin' then return true; end if;

  select * into v_task from public.tasks t where t.id = p_task_id;
  if not found then return false; end if;

  if v_task.created_by = v_uid or v_task.owner_id = v_uid then
    return true;
  end if;

  if exists (
    select 1 from public.task_assignees ta
    where ta.task_id = p_task_id and ta.user_id = v_uid
  ) then
    return true;
  end if;

  if v_task.department_id is null or not (v_task.department_id = any(v_depts)) then
    return false;
  end if;

  if v_role = 'hod' then
    return true;
  end if;

  if v_role = 'tl' then
    return exists (
      select 1 from public.profiles op
      where op.id = v_task.owner_id
        and (
          op.reports_to = v_uid
          or (op.role = 'junior' and op.reports_to is null and v_task.department_id = any(op.department_ids))
        )
    )
    or exists (
      select 1 from public.task_assignees ta
      join public.profiles ap on ap.id = ta.user_id
      where ta.task_id = p_task_id
        and (
          ap.reports_to = v_uid
          or (ap.role = 'junior' and ap.reports_to is null and v_task.department_id = any(ap.department_ids))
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
  v_depts uuid[];
  v_task public.tasks%rowtype;
begin
  if v_uid is null or p_task_id is null then
    return false;
  end if;

  select p.role, p.department_ids into v_role, v_depts
  from public.profiles p
  where p.id = v_uid and p.is_active = true;
  if not found then return false; end if;

  if v_role = 'admin' then return true; end if;

  select * into v_task from public.tasks t where t.id = p_task_id;
  if not found then return false; end if;

  if v_task.created_by = v_uid or v_task.owner_id = v_uid then
    return true;
  end if;

  return v_role = 'hod'
    and v_task.department_id is not null
    and v_task.department_id = any(v_depts);
end;
$$;

-- Return type changes (adds department_ids), so drop + recreate
drop function if exists public.get_assignable_profiles();
create function public.get_assignable_profiles()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  department_id uuid,
  department_ids uuid[],
  reports_to uuid,
  avatar_url text,
  is_active boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.email, p.role, p.department_id, p.department_ids,
         p.reports_to, p.avatar_url, p.is_active
  from public.profiles p
  where p.is_active = true
    and public.can_assign(p.id)
  order by public.role_rank(p.role) desc, p.full_name asc;
$$;

-- Assignee field-lock trigger: HOD of ANY of the task's department may edit
create or replace function public.handle_tasks_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_depts uuid[];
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

  if v_uid is not null then
    select role, department_ids into v_role, v_depts from public.profiles where id = v_uid;
    if coalesce(v_role, '') <> 'admin'
       and old.created_by <> v_uid
       and old.owner_id <> v_uid
       and not (v_role = 'hod' and old.department_id is not null and old.department_id = any(v_depts))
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

-- ============================================================================
-- 4. POLICIES
-- ============================================================================

drop policy if exists "profiles_select_policy" on public.profiles;
create policy "profiles_select_policy"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.my_role() = 'admin'
    or (
      public.my_role() in ('hod', 'tl')
      and department_ids && public.my_departments()
    )
  );

drop policy if exists "tasks_insert_policy" on public.tasks;
create policy "tasks_insert_policy"
  on public.tasks for insert to authenticated
  with check (
    public.my_role() in ('admin', 'hod', 'tl')
    and created_by = (select auth.uid())
    and (
      public.my_role() = 'admin'
      or (department_id is not null and department_id = any(public.my_departments()))
    )
  );

drop policy if exists "time_logs_select_policy" on public.time_logs;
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
          and t.department_id = any(public.my_departments())
      )
    )
  );

-- ============================================================================
-- 5. VIEWS: department headcount counts every membership
-- ============================================================================

create or replace view public.v_department_stats
with (security_invoker = true) as
with dept_members as (
  select d as department_id, count(*) filter (where p.is_active = true)::bigint as member_count
  from public.profiles p
  cross join lateral unnest(p.department_ids) as d
  group by d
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
-- 6. GRANTS
-- ============================================================================

revoke execute on function public.my_departments() from public, anon;
revoke execute on function public.get_assignable_profiles() from public, anon;
revoke execute on function public.handle_profiles_departments() from public, anon, authenticated;
revoke execute on function public.handle_departments_before_delete() from public, anon, authenticated;
grant execute on function public.my_departments(), public.get_assignable_profiles() to authenticated;
grant select on public.v_department_stats to authenticated;
