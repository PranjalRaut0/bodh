-- This trigger runs before row level security, so it must not answer questions about
-- a project's members for someone who could not add a task there anyway.
create or replace function private.check_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.can_work(new.project_id, auth.uid()) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if new.assignee_id is not null and not exists (
    select 1 from public.project_members m where m.project_id = new.project_id and m.member_id = new.assignee_id
  ) then
    raise exception 'Tasks can only be assigned to project members' using errcode = '23514';
  end if;
  return new;
end $$;

-- Work a moderator has hidden cannot be shown again by turning it into a project.
create function private.check_origin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.contributions c where c.id = new.origin_contribution_id and c.hidden_at is not null) then
    raise exception 'A moderator has hidden this, so it cannot become a project' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger projects_check_origin before update of origin_contribution_id on public.projects
  for each row when (new.origin_contribution_id is not null) execute function private.check_origin();
