-- Contributions, membership, versions, activity, attachments, private notes.

create type public.contribution_type as enum ('idea', 'proposal', 'resource', 'project');
create type public.visibility as enum ('private', 'collaborators', 'public');
create type public.contribution_status as enum ('open', 'in_progress', 'paused', 'completed');
create type public.project_role as enum ('lead', 'co_researcher', 'contributor', 'mentor');

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  type public.contribution_type not null,
  creator_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null default '' check (char_length(body) <= 50000),
  question text not null default '' check (char_length(question) <= 2000),
  -- Fields that only some types use: objectives, method, plan, resource_kind, link, license.
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object' and pg_column_size(details) < 40000),
  refs text[] not null default '{}' check (cardinality(refs) <= 100),
  fields text[] not null default '{}' check (cardinality(fields) <= 8),
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  seeking text not null default '' check (char_length(seeking) <= 160),
  status public.contribution_status not null default 'open',
  visibility public.visibility not null default 'private',
  published_at timestamptz,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint link_is_safe check (coalesce(details ->> 'link', '') = '' or details ->> 'link' ~* '^https?://[^\s]+$')
);
create index contributions_public_feed on public.contributions (published_at desc)
  where published_at is not null and hidden_at is null and visibility = 'public';
create index contributions_creator on public.contributions (creator_id, updated_at desc);

-- Access and authorship are separate flags. Owning a contribution sets neither authorship nor credit.
create table public.contribution_members (
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  has_access boolean not null default true,
  can_edit boolean not null default false,
  is_author boolean not null default false,
  credit text not null default '' check (char_length(credit) <= 200),
  created_at timestamptz not null default now(),
  primary key (contribution_id, member_id)
);
create index contribution_members_member on public.contribution_members (member_id);

create table public.project_members (
  project_id uuid not null references public.contributions (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  role public.project_role not null,
  created_at timestamptz not null default now(),
  primary key (project_id, member_id)
);
create index project_members_member on public.project_members (member_id);

create table public.contribution_versions (
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  version int not null,
  author_id uuid references public.profiles (id) on delete set null,
  title text not null,
  body text not null,
  question text not null,
  details jsonb not null,
  refs text[] not null,
  created_at timestamptz not null default now(),
  primary key (contribution_id, version)
);

create table public.activity (
  id bigint generated always as identity primary key,
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  kind text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_contribution on public.activity (contribution_id, created_at desc);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  uploader_id uuid references public.profiles (id) on delete set null,
  storage_path text not null unique,
  filename text not null check (char_length(filename) between 1 and 200),
  size bigint not null,
  mime_type text not null,
  created_at timestamptz not null default now()
);
create index attachments_contribution on public.attachments (contribution_id, created_at);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('note', 'reference')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null default '' check (char_length(body) <= 20000),
  url text not null default '' check (url = '' or url ~* '^https?://[^\s]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notes_owner on public.notes (owner_id, kind, updated_at desc);

-- ---------------------------------------------------------------- access rules
-- These read the tables directly (security definer), which is what keeps the
-- policies on contributions and members from calling each other.

create function private.is_collaborator(p_id uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.contribution_members m
                 where m.contribution_id = p_id and m.member_id = p_member and m.has_access)
      or exists (select 1 from public.project_members m
                 where m.project_id = p_id and m.member_id = p_member);
$$;

-- Set form of the above, so list queries evaluate membership once instead of per row.
create function private.my_contribution_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select contribution_id from public.contribution_members where member_id = auth.uid() and has_access
  union
  select project_id from public.project_members where member_id = auth.uid();
$$;

create function private.can_read(p_id uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.contributions c
    where c.id = p_id and (
      c.creator_id = p_member
      or (c.published_at is not null and c.hidden_at is null and (
        c.visibility = 'public'
        or (c.visibility = 'collaborators' and private.is_collaborator(c.id, p_member))
      ))
    )
  );
$$;

-- Creator for ideas, proposals and resources; project lead for projects.
create function private.can_manage(p_id uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_read(p_id, p_member) and exists (
    select 1 from public.contributions c
    where c.id = p_id and (
      (c.type <> 'project' and c.creator_id = p_member)
      or (c.type = 'project' and exists (
        select 1 from public.project_members m
        where m.project_id = c.id and m.member_id = p_member and m.role = 'lead'))
    )
  );
$$;

create function private.can_edit(p_id uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_read(p_id, p_member) and exists (
    select 1 from public.contributions c
    where c.id = p_id and (
      (c.published_at is null and c.creator_id = p_member)
      or (c.type <> 'project' and (c.creator_id = p_member or exists (
        select 1 from public.contribution_members m
        where m.contribution_id = c.id and m.member_id = p_member and m.has_access and m.can_edit)))
      or (c.type = 'project' and exists (
        select 1 from public.project_members m
        where m.project_id = c.id and m.member_id = p_member and m.role in ('lead', 'co_researcher')))
    )
  );
$$;

-- Tasks, milestones, project entries and files. Mentors read and comment only.
create function private.can_work(p_id uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_edit(p_id, p_member) or (
    private.can_read(p_id, p_member) and exists (
      select 1 from public.project_members m
      where m.project_id = p_id and m.member_id = p_member and m.role <> 'mentor')
  );
$$;

grant execute on function
  private.is_collaborator, private.my_contribution_ids, private.can_read,
  private.can_manage, private.can_edit, private.can_work
  to anon, authenticated;

-- ---------------------------------------------------------------- bookkeeping

create function private.log_activity(p_id uuid, p_kind text, p_data jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.activity (contribution_id, actor_id, kind, data) values (p_id, auth.uid(), p_kind, p_data);
$$;

create function private.contribution_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.contribution_members (contribution_id, member_id, can_edit) values (new.id, new.creator_id, true);
  if new.type = 'project' then
    insert into public.project_members (project_id, member_id, role) values (new.id, new.creator_id, 'lead');
  end if;
  return new;
end $$;
create trigger contributions_created after insert on public.contributions
  for each row execute function private.contribution_created();

create function private.guard_contribution() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.visibility <> old.visibility and auth.uid() is not null then
    if not private.can_manage(old.id, auth.uid()) then
      raise exception 'Only the lead can change who sees this' using errcode = '42501';
    end if;
    if new.visibility = 'private' and old.creator_id <> auth.uid() then
      raise exception 'Only the creator can make this private' using errcode = '42501';
    end if;
  end if;
  if new.published_at is not distinct from old.published_at and new.hidden_at is not distinct from old.hidden_at then
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger contributions_guard before update on public.contributions
  for each row execute function private.guard_contribution();

-- Versions start at publication, so text written while drafting is never exposed later.
create function private.contribution_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_version int;
begin
  if new.published_at is null then return new; end if;
  if old.published_at is null
     or (new.title, new.body, new.question, new.details, new.refs)
        is distinct from (old.title, old.body, old.question, old.details, old.refs) then
    select coalesce(max(version), 0) + 1 into v_version
      from public.contribution_versions where contribution_id = new.id;
    insert into public.contribution_versions
      (contribution_id, version, author_id, title, body, question, details, refs)
    values (new.id, v_version, coalesce(auth.uid(), new.creator_id),
            new.title, new.body, new.question, new.details, new.refs);
    perform private.log_activity(new.id,
      case when old.published_at is null then 'published' else 'version' end,
      jsonb_build_object('version', v_version));
  end if;
  if old.published_at is not null and new.visibility <> old.visibility then
    perform private.log_activity(new.id, 'visibility', jsonb_build_object('to', new.visibility));
  end if;
  if old.published_at is not null and new.status <> old.status then
    perform private.log_activity(new.id, 'status', jsonb_build_object('to', new.status));
  end if;
  return new;
end $$;
create trigger contributions_changed after update on public.contributions
  for each row execute function private.contribution_changed();

create function private.guard_member_flags() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.can_manage(old.contribution_id, auth.uid())
     and (new.can_edit, new.is_author) is distinct from (old.can_edit, old.is_author) then
    raise exception 'Only the lead can change these' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger contribution_members_guard before update on public.contribution_members
  for each row execute function private.guard_member_flags();

create trigger notes_touch before update on public.notes
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------- policies

alter table public.contributions enable row level security;
alter table public.contribution_members enable row level security;
alter table public.project_members enable row level security;
alter table public.contribution_versions enable row level security;
alter table public.activity enable row level security;
alter table public.attachments enable row level security;
alter table public.notes enable row level security;

grant select on public.contributions, public.contribution_members, public.project_members,
  public.contribution_versions, public.activity, public.attachments to anon, authenticated;

-- published_at and hidden_at are not writable: publishing and moderation go through functions.
grant insert (id, type, creator_id, title, body, question, details, refs, fields, tags, seeking, status, visibility),
  update (title, body, question, details, refs, fields, tags, seeking, status, visibility), delete
  on public.contributions to authenticated;

create policy "read contributions" on public.contributions for select to anon, authenticated using (
  creator_id = (select auth.uid())
  or (published_at is not null and hidden_at is null and (
    visibility = 'public'
    or (visibility = 'collaborators' and id in (select private.my_contribution_ids()))
  ))
  -- Moderators can still open public work after hiding it. Never drafts or non-public work.
  or (published_at is not null and hidden_at is not null and visibility = 'public'
      and (select private.is_moderator()))
);
create policy "members create" on public.contributions for insert to authenticated
  with check (creator_id = (select auth.uid()));
create policy "editors update" on public.contributions for update to authenticated
  using (private.can_edit(id, (select auth.uid()))) with check (private.can_edit(id, (select auth.uid())));
create policy "creators delete drafts" on public.contributions for delete to authenticated
  using (creator_id = (select auth.uid()) and published_at is null);

-- Child rows inherit the parent's access: the subquery runs under the parent's own policy.
create policy "read with parent" on public.contribution_members for select to anon, authenticated
  using (exists (select 1 from public.contributions c where c.id = contribution_id));
create policy "read with parent" on public.project_members for select to anon, authenticated
  using (exists (select 1 from public.contributions c where c.id = project_id));
create policy "read with parent" on public.contribution_versions for select to anon, authenticated
  using (exists (select 1 from public.contributions c where c.id = contribution_id));
create policy "read with parent" on public.activity for select to anon, authenticated
  using (exists (select 1 from public.contributions c where c.id = contribution_id));
create policy "read with parent" on public.attachments for select to anon, authenticated
  using (exists (select 1 from public.contributions c where c.id = contribution_id));

grant update (can_edit, is_author, credit) on public.contribution_members to authenticated;
create policy "leads set flags, members describe their own work" on public.contribution_members
  for update to authenticated
  using (private.can_manage(contribution_id, (select auth.uid()))
         or (member_id = (select auth.uid()) and private.can_read(contribution_id, (select auth.uid()))))
  with check (true);

grant delete on public.attachments to authenticated;
create policy "editors remove files" on public.attachments for delete to authenticated
  using (private.can_work(contribution_id, (select auth.uid())));

grant select, insert, update, delete on public.notes to authenticated;
create policy "notes are private to their owner" on public.notes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------- publishing

create function public.publish_contribution(p_id uuid, p_visibility public.visibility) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_visibility = 'private' then
    raise exception 'Choose Collaborators or Public to publish' using errcode = '22023';
  end if;
  update public.contributions set visibility = p_visibility, published_at = now()
    where id = p_id and creator_id = auth.uid() and published_at is null;
  if not found then raise exception 'Draft not found' using errcode = 'P0002'; end if;
end $$;
grant execute on function public.publish_contribution to authenticated;

-- ---------------------------------------------------------------- files

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 10485760, array[
  'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'text/csv', 'text/plain', 'application/zip', 'application/x-zip-compressed'
]) on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Objects are stored as <contribution id>/<random id>/<file name>.
create function private.path_contribution(p_path text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return split_part(p_path, '/', 1)::uuid;
exception when invalid_text_representation then
  return null;
end $$;
grant execute on function private.path_contribution to anon, authenticated;

create policy "files open with their contribution" on storage.objects for select to anon, authenticated
  using (bucket_id = 'attachments'
         and exists (select 1 from public.attachments a where a.storage_path = name));
create policy "editors upload files" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments'
              and private.can_work(private.path_contribution(name), (select auth.uid())));
create policy "editors delete files" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments'
         and private.can_work(private.path_contribution(name), (select auth.uid())));

-- Records an uploaded object. Size and type come from storage, not from the caller.
create function public.register_attachment(p_path text, p_filename text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_contribution uuid := private.path_contribution(p_path);
  v_meta jsonb;
  v_id uuid;
begin
  if v_contribution is null or not private.can_work(v_contribution, auth.uid()) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select metadata into v_meta from storage.objects where bucket_id = 'attachments' and name = p_path;
  if v_meta is null then raise exception 'File not found' using errcode = 'P0002'; end if;
  insert into public.attachments (contribution_id, uploader_id, storage_path, filename, size, mime_type)
  values (v_contribution, auth.uid(), p_path, left(p_filename, 200),
          coalesce((v_meta ->> 'size')::bigint, 0), coalesce(v_meta ->> 'mimetype', 'application/octet-stream'))
  returning id into v_id;
  return v_id;
end $$;
grant execute on function public.register_attachment to authenticated;
