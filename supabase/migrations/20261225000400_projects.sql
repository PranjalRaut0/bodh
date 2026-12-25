-- Projects, tasks, milestones, entries, invitations, join requests.

create table public.projects (
  contribution_id uuid primary key references public.contributions (id) on delete cascade,
  objective text not null default '' check (char_length(objective) <= 5000),
  -- The idea, proposal or resource this grew from.
  origin_contribution_id uuid unique references public.contributions (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (contribution_id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  assignee_id uuid references public.profiles (id) on delete set null,
  due_on date,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index tasks_project on public.tasks (project_id, created_at);
create index tasks_assignee on public.tasks (assignee_id) where status <> 'done';

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (contribution_id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index milestones_project on public.milestones (project_id, created_at);

create table public.project_entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (contribution_id) on delete cascade,
  kind text not null check (kind in ('document', 'reference', 'result', 'update')),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  body text not null default '' check (char_length(body) <= 20000),
  url text not null default '' check (url = '' or url ~* '^https?://[^\s]+$'),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index project_entries_project on public.project_entries (project_id, kind, created_at desc);

create type public.request_status as enum ('pending', 'accepted', 'declined', 'withdrawn');

create table public.join_requests (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  message text not null default '' check (char_length(message) <= 1000),
  status public.request_status not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index join_requests_one_pending on public.join_requests (contribution_id, member_id) where status = 'pending';
create index join_requests_member on public.join_requests (member_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  role public.project_role not null default 'contributor' check (role <> 'lead'),
  status public.request_status not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index invitations_one_pending on public.invitations (contribution_id, member_id) where status = 'pending';
create index invitations_member on public.invitations (member_id);

-- An invitation to a draft or private work waits: the invitee must not learn it exists.
create function private.is_shared(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.contributions c where c.id = p_id
    and c.published_at is not null and c.hidden_at is null and c.visibility <> 'private');
$$;
grant execute on function private.is_shared to authenticated;

create or replace function private.can_see_notification(p_contribution uuid, p_kind text, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_contribution is null
    or private.can_read(p_contribution, p_member)
    or (p_kind = 'invitation' and private.is_shared(p_contribution) and exists (
      select 1 from public.invitations i
      where i.contribution_id = p_contribution and i.member_id = p_member and i.status = 'pending'));
$$;

-- ---------------------------------------------------------------- triggers

create or replace function private.contribution_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.contribution_members (contribution_id, member_id, can_edit, has_access)
    values (new.id, new.creator_id, new.type <> 'project', new.type <> 'project');
  if new.type = 'project' then
    insert into public.projects (contribution_id) values (new.id);
    insert into public.project_members (project_id, member_id, role) values (new.id, new.creator_id, 'lead');
  end if;
  return new;
end $$;

-- Authorship and credit live in contribution_members, so each project member gets a
-- row there. It grants no access and says nothing about authorship by itself.
create function private.project_member_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.contribution_members (contribution_id, member_id, has_access)
    values (new.project_id, new.member_id, false) on conflict do nothing;
  return new;
end $$;
create trigger project_members_added after insert on public.project_members
  for each row execute function private.project_member_added();

create function private.check_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.project_members m where m.project_id = new.project_id and m.member_id = new.assignee_id
  ) then
    raise exception 'Tasks can only be assigned to project members' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger tasks_check before insert or update of assignee_id on public.tasks
  for each row execute function private.check_task();

create function private.project_work_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'tasks' then
    if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
      perform private.log_activity(new.project_id, 'task_done', jsonb_build_object('title', new.title));
    end if;
    if new.assignee_id is not null and (tg_op = 'INSERT' or old.assignee_id is distinct from new.assignee_id) then
      perform private.notify(new.assignee_id, 'task', new.project_id, null, jsonb_build_object('title', new.title));
    end if;
  elsif tg_table_name = 'milestones' then
    if new.done and (tg_op = 'INSERT' or not old.done) then
      perform private.log_activity(new.project_id, 'milestone_done', jsonb_build_object('title', new.title));
    end if;
  else
    perform private.log_activity(new.project_id, 'entry', jsonb_build_object('kind', new.kind, 'title', new.title));
  end if;
  return new;
end $$;
create trigger tasks_changed after insert or update on public.tasks
  for each row execute function private.project_work_changed();
create trigger milestones_changed after insert or update on public.milestones
  for each row execute function private.project_work_changed();
create trigger project_entries_added after insert on public.project_entries
  for each row execute function private.project_work_changed();

create function private.announce_invitations() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_shared(new.id) then
    perform private.notify(i.member_id, 'invitation', new.id, null,
        jsonb_build_object('role', i.role), 'invitation:' || i.id)
      from public.invitations i where i.contribution_id = new.id and i.status = 'pending';
  end if;
  return new;
end $$;
create trigger contributions_invitations after update of published_at, visibility on public.contributions
  for each row execute function private.announce_invitations();

-- ---------------------------------------------------------------- policies

alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.milestones enable row level security;
alter table public.project_entries enable row level security;
alter table public.join_requests enable row level security;
alter table public.invitations enable row level security;

grant select on public.projects, public.tasks, public.milestones, public.project_entries to anon, authenticated;
grant update (objective) on public.projects to authenticated;
create policy "read with parent" on public.projects for select to anon, authenticated
  using (exists (select 1 from public.contributions c where c.id = contribution_id));
create policy "editors set the objective" on public.projects for update to authenticated
  using (private.can_edit(contribution_id, (select auth.uid())))
  with check (private.can_edit(contribution_id, (select auth.uid())));

grant insert (project_id, title, status, assignee_id, due_on), update (title, status, assignee_id, due_on), delete
  on public.tasks to authenticated;
grant insert (project_id, title, done), update (title, done), delete on public.milestones to authenticated;
grant insert (project_id, kind, title, body, url), update (title, body, url), delete on public.project_entries to authenticated;

do $$
declare t text;
begin
  foreach t in array array['tasks', 'milestones', 'project_entries'] loop
    execute format($p$
      create policy "read with parent" on public.%1$I for select to anon, authenticated
        using (exists (select 1 from public.contributions c where c.id = project_id));
      create policy "team adds" on public.%1$I for insert to authenticated
        with check (private.can_work(project_id, (select auth.uid())));
      create policy "team edits" on public.%1$I for update to authenticated
        using (private.can_work(project_id, (select auth.uid())))
        with check (private.can_work(project_id, (select auth.uid())));
      create policy "team removes" on public.%1$I for delete to authenticated
        using (private.can_work(project_id, (select auth.uid())));
    $p$, t);
  end loop;
end $$;

grant select on public.join_requests, public.invitations to authenticated;
create policy "requester and lead" on public.join_requests for select to authenticated
  using (member_id = (select auth.uid()) or private.can_manage(contribution_id, (select auth.uid())));
create policy "invitee and lead" on public.invitations for select to authenticated
  using ((member_id = (select auth.uid()) and private.is_shared(contribution_id))
         or private.can_manage(contribution_id, (select auth.uid())));

-- ---------------------------------------------------------------- membership workflow

create function private.require_manager(p_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_manage(p_id, auth.uid()) then
    raise exception 'Only the lead can do this' using errcode = '42501';
  end if;
end $$;

create function private.add_collaborator(p_id uuid, p_member uuid, p_role public.project_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.projects where contribution_id = p_id) then
    insert into public.project_members (project_id, member_id, role) values (p_id, p_member, p_role)
      on conflict do nothing;
  else
    insert into public.contribution_members (contribution_id, member_id) values (p_id, p_member)
      on conflict (contribution_id, member_id) do update set has_access = true;
  end if;
  insert into public.activity (contribution_id, actor_id, kind) values (p_id, p_member, 'joined');
end $$;

create function public.request_join(p_id uuid, p_message text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_request uuid;
begin
  if auth.uid() is null or not private.can_comment(p_id, auth.uid()) then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  if private.is_collaborator(p_id, auth.uid()) then
    raise exception 'You are already a collaborator' using errcode = '23505';
  end if;
  insert into public.join_requests (contribution_id, member_id, message)
    values (p_id, auth.uid(), left(coalesce(p_message, ''), 1000))
    on conflict (contribution_id, member_id) where status = 'pending' do nothing
    returning id into v_request;
  if v_request is null then return; end if;
  perform private.notify(t.member_id, 'join_request', p_id, null, '{}', 'join_request:' || v_request)
  from (
    select c.creator_id as member_id from public.contributions c where c.id = p_id and c.type <> 'project'
    union
    select m.member_id from public.project_members m where m.project_id = p_id and m.role = 'lead'
  ) t;
end $$;

create function public.respond_join_request(p_request uuid, p_accept boolean, p_role public.project_role default 'contributor')
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.join_requests;
begin
  select * into r from public.join_requests where id = p_request and status = 'pending' for update;
  if r.id is null then raise exception 'Request not found' using errcode = 'P0002'; end if;
  perform private.require_manager(r.contribution_id);
  update public.join_requests set status = case when p_accept then 'accepted' else 'declined' end::public.request_status,
    decided_at = now() where id = r.id;
  if p_accept then
    perform private.add_collaborator(r.contribution_id, r.member_id, p_role);
    update public.invitations set status = 'accepted', decided_at = now()
      where contribution_id = r.contribution_id and member_id = r.member_id and status = 'pending';
  end if;
  perform private.notify(r.member_id, case when p_accept then 'request_accepted' else 'request_declined' end, r.contribution_id);
  return r.contribution_id;
end $$;

create function public.withdraw_join_request(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.join_requests set status = 'withdrawn', decided_at = now()
    where contribution_id = p_id and member_id = auth.uid() and status = 'pending';
$$;

create function public.invite_member(p_id uuid, p_handle text, p_role public.project_role default 'contributor')
returns void language plpgsql security definer set search_path = '' as $$
declare v_member uuid; v_invitation uuid;
begin
  perform private.require_manager(p_id);
  select id into v_member from public.profiles where handle = lower(btrim(p_handle, ' @'));
  if v_member is null then raise exception 'No member with that handle' using errcode = 'P0002'; end if;
  if v_member = auth.uid() or private.is_collaborator(p_id, v_member) then
    raise exception 'Already a collaborator' using errcode = '23505';
  end if;
  insert into public.invitations (contribution_id, member_id, inviter_id, role)
    values (p_id, v_member, auth.uid(), p_role)
    on conflict (contribution_id, member_id) where status = 'pending' do update set role = excluded.role
    returning id into v_invitation;
  if private.is_shared(p_id) then
    perform private.notify(v_member, 'invitation', p_id, null,
      jsonb_build_object('role', p_role), 'invitation:' || v_invitation);
  end if;
end $$;

create function public.revoke_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select contribution_id into v_id from public.invitations where id = p_invitation and status = 'pending';
  if v_id is null then raise exception 'Invitation not found' using errcode = 'P0002'; end if;
  perform private.require_manager(v_id);
  update public.invitations set status = 'withdrawn', decided_at = now() where id = p_invitation;
  return v_id;
end $$;

create function public.respond_invitation(p_invitation uuid, p_accept boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.invitations;
begin
  select * into i from public.invitations
    where id = p_invitation and member_id = auth.uid() and status = 'pending' for update;
  if i.id is null or not private.is_shared(i.contribution_id) then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  update public.invitations set status = case when p_accept then 'accepted' else 'declined' end::public.request_status,
    decided_at = now() where id = i.id;
  if p_accept then
    perform private.add_collaborator(i.contribution_id, i.member_id, i.role);
    update public.join_requests set status = 'accepted', decided_at = now()
      where contribution_id = i.contribution_id and member_id = i.member_id and status = 'pending';
  end if;
  update public.notifications set read_at = now()
    where member_id = auth.uid() and group_key = 'invitation:' || i.id and read_at is null;
  perform private.notify(i.inviter_id, case when p_accept then 'invitation_accepted' else 'invitation_declined' end, i.contribution_id);
  return i.contribution_id;
end $$;

-- Titles come through here because an invitee cannot read collaborators-only work yet.
create function public.my_invitations() returns table (
  id uuid, contribution_id uuid, title text, type public.contribution_type, role public.project_role,
  inviter_name text, inviter_handle text, created_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select i.id, c.id, c.title, c.type, i.role, p.name, p.handle, i.created_at
  from public.invitations i
  join public.contributions c on c.id = i.contribution_id
  join public.profiles p on p.id = i.inviter_id
  where i.member_id = auth.uid() and i.status = 'pending' and private.is_shared(c.id)
  order by i.created_at desc;
$$;

create function private.guard_last_lead(p_id uuid, p_member uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.projects where contribution_id = p_id) and not exists (
    select 1 from public.project_members where project_id = p_id and role = 'lead' and member_id <> p_member
  ) then
    raise exception 'A project needs at least one lead' using errcode = '23514';
  end if;
end $$;

create function public.set_project_role(p_id uuid, p_member uuid, p_role public.project_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_manager(p_id);
  -- Serialise role changes on one project so two leads cannot demote each other at once.
  perform 1 from public.projects where contribution_id = p_id for update;
  if p_role <> 'lead' then perform private.guard_last_lead(p_id, p_member); end if;
  update public.project_members set role = p_role
    where project_id = p_id and member_id = p_member and role <> p_role;
  if found then
    perform private.log_activity(p_id, 'role', jsonb_build_object('member', p_member, 'role', p_role));
    perform private.notify(p_member, 'role', p_id, null, jsonb_build_object('role', p_role));
  end if;
end $$;

-- Removing someone ends their access. Authorship and credit already recorded stay.
create function public.remove_member(p_id uuid, p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_member <> auth.uid() then perform private.require_manager(p_id); end if;
  if exists (select 1 from public.contributions where id = p_id and type <> 'project' and creator_id = p_member) then
    raise exception 'The creator cannot be removed' using errcode = '23514';
  end if;
  perform 1 from public.projects where contribution_id = p_id for update;
  if exists (select 1 from public.project_members where project_id = p_id and member_id = p_member and role = 'lead') then
    perform private.guard_last_lead(p_id, p_member);
  end if;
  if not private.is_collaborator(p_id, p_member) then
    raise exception 'Not a collaborator' using errcode = 'P0002';
  end if;
  delete from public.project_members where project_id = p_id and member_id = p_member;
  update public.contribution_members set has_access = false, can_edit = false
    where contribution_id = p_id and member_id = p_member;
  update public.tasks set assignee_id = null where project_id = p_id and assignee_id = p_member and status <> 'done';
  insert into public.activity (contribution_id, actor_id, kind) values (p_id, p_member, 'left');
end $$;

-- Starts a project from an existing contribution and links back to it. The original
-- keeps its page, comments and versions; text, team, credit and references carry over.
create function public.promote_to_project(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.contributions; v_project uuid;
begin
  select * into c from public.contributions
    where id = p_id and creator_id = auth.uid() and type <> 'project' for update;
  if c.id is null then raise exception 'Not found' using errcode = 'P0002'; end if;
  select contribution_id into v_project from public.projects where origin_contribution_id = p_id;
  if v_project is not null then return v_project; end if;

  insert into public.contributions (type, creator_id, title, body, fields, tags, seeking, status, visibility)
    values ('project', c.creator_id, c.title, c.body, c.fields, c.tags, c.seeking, 'in_progress', c.visibility)
    returning id into v_project;
  update public.projects set objective = c.question, origin_contribution_id = c.id where contribution_id = v_project;
  insert into public.project_members (project_id, member_id, role)
    select v_project, m.member_id, 'contributor' from public.contribution_members m
    where m.contribution_id = p_id and m.has_access and m.member_id <> c.creator_id;
  update public.contribution_members n set is_author = o.is_author, credit = o.credit
    from public.contribution_members o
    where n.contribution_id = v_project and o.contribution_id = p_id and o.member_id = n.member_id;
  insert into public.project_entries (project_id, kind, title, url)
    select v_project, 'reference', left(r, 300), coalesce(substring(r from 'https?://[^\s]+'), '')
    from unnest(c.refs) r where btrim(r) <> '';
  if c.published_at is not null then
    update public.contributions set published_at = now() where id = v_project;
    perform private.notify(m.member_id, 'promoted', v_project)
      from public.project_members m where m.project_id = v_project;
  end if;
  return v_project;
end $$;

grant execute on function
  public.request_join, public.respond_join_request, public.withdraw_join_request, public.invite_member,
  public.revoke_invitation, public.respond_invitation, public.my_invitations, public.set_project_role,
  public.remove_member, public.promote_to_project
  to authenticated;

create function public.my_notifications(p_filter text default 'all', p_limit int default 50) returns table (
  id bigint, kind text, data jsonb, read_at timestamptz, created_at timestamptz, comment_id uuid,
  contribution_id uuid, title text, type public.contribution_type, actor_name text, actor_handle text
) language sql stable security definer set search_path = '' as $$
  select n.id, n.kind, n.data, n.read_at, n.created_at, n.comment_id, c.id, c.title, c.type, p.name, p.handle
  from public.notifications n
  left join public.contributions c on c.id = n.contribution_id
  left join public.profiles p on p.id = n.actor_id
  where n.member_id = auth.uid()
    and private.can_see_notification(n.contribution_id, n.kind, auth.uid())
    and case p_filter
      when 'invitations' then n.kind in ('invitation', 'invitation_accepted', 'invitation_declined',
                                         'join_request', 'request_accepted', 'request_declined')
      when 'mentions' then n.kind = 'mention'
      else true end
  order by n.created_at desc, n.id desc limit least(p_limit, 100);
$$;
grant execute on function public.my_notifications to authenticated;

-- What the signed-in member may do on one page, in a single round trip. Only the
-- interface uses this; every write is checked again by the rules above.
create function public.viewer_state(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'is_creator', c.creator_id = auth.uid(),
    'is_collaborator', private.is_collaborator(c.id, auth.uid()),
    'can_edit', private.can_edit(c.id, auth.uid()),
    'can_manage', private.can_manage(c.id, auth.uid()),
    'can_work', private.can_work(c.id, auth.uid()),
    'role', (select m.role from public.project_members m where m.project_id = c.id and m.member_id = auth.uid()),
    'requested', exists (select 1 from public.join_requests r
      where r.contribution_id = c.id and r.member_id = auth.uid() and r.status = 'pending'),
    'saved', exists (select 1 from public.saves s where s.contribution_id = c.id and s.member_id = auth.uid()),
    'reactions', coalesce((select jsonb_agg(coalesce(r.comment_id::text, '') || ':' || r.kind)
      from public.reactions r where r.contribution_id = c.id and r.member_id = auth.uid()), '[]'::jsonb)
  )
  from public.contributions c where c.id = p_id and private.can_read(c.id, auth.uid());
$$;
grant execute on function public.viewer_state to authenticated;
