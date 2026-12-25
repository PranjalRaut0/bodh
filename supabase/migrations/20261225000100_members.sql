-- Members: profiles, affiliations and the privilege baseline.

create extension if not exists pg_trgm with schema extensions;

-- Helpers live in a schema the API does not expose.
create schema private;
grant usage on schema private to anon, authenticated, service_role;

-- Nothing is reachable through the API unless a migration grants it.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres in schema public grant all on tables to service_role;
alter default privileges for role postgres in schema public grant execute on functions to service_role;
alter default privileges for role postgres in schema private grant execute on functions to service_role;

create type public.account_type as enum ('student', 'faculty', 'researcher', 'mentor');

create function private.links_are_safe(links jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(links) = 'object'
     and not exists (
       select 1 from jsonb_each(links) e
       where jsonb_typeof(e.value) <> 'string' or (e.value #>> '{}') !~* '^https?://[^\s]+$'
     );
$$;
grant execute on function private.links_are_safe to authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  account_type public.account_type not null default 'student',
  current_work text not null default '' check (char_length(current_work) <= 200),
  bio text not null default '' check (char_length(bio) <= 2000),
  interests text[] not null default '{}' check (cardinality(interests) <= 20),
  skills text[] not null default '{}' check (cardinality(skills) <= 20),
  links jsonb not null default '{}' check (private.links_are_safe(links)),
  -- Personal fields are public unless named here.
  hidden_fields text[] not null default '{}'
    check (hidden_fields <@ array['current_work', 'bio', 'interests', 'skills', 'links', 'affiliations']),
  -- Set by hand in the database. No API role holds a privilege on this column.
  is_moderator boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_name_trgm on public.profiles using gin (name extensions.gin_trgm_ops);

create table public.affiliations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  organisation text not null check (char_length(btrim(organisation)) between 1 and 160),
  role text not null default '' check (char_length(role) <= 120),
  status text not null default 'unverified' check (status = 'unverified'),
  created_at timestamptz not null default now()
);
create index affiliations_member on public.affiliations (member_id);
create index affiliations_organisation_trgm on public.affiliations using gin (organisation extensions.gin_trgm_ops);

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Every new account gets a profile. Metadata is user input, so it is validated here.
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), 'New member'), 80);
  v_type text := new.raw_user_meta_data ->> 'account_type';
  v_base text := btrim(left(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), 24), '-');
  v_handle text;
begin
  if char_length(v_base) < 3 then v_base := 'member'; end if;
  v_handle := v_base;
  while exists (select 1 from public.profiles where handle = v_handle) loop
    v_handle := v_base || '-' || substr(md5(random()::text), 1, 4);
  end loop;
  insert into public.profiles (id, handle, name, account_type)
  values (
    new.id, v_handle, v_name,
    case when v_type in ('student', 'faculty', 'researcher', 'mentor')
      then v_type::public.account_type else 'student' end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.create_profile();

create function private.shows_field(p_member uuid, p_field text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = p_member and not p_field = any (p.hidden_fields)
  );
$$;
grant execute on function private.shows_field to anon, authenticated;

create function private.is_moderator() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_moderator from public.profiles p where p.id = auth.uid()), false);
$$;
grant execute on function private.is_moderator to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.affiliations enable row level security;

-- Personal fields are left out of this grant on purpose: they are only
-- readable through member_profile(), which applies the member's choices.
grant select (id, handle, name, account_type, created_at) on public.profiles to anon, authenticated;
grant update (handle, name, account_type, current_work, bio, interests, skills, links, hidden_fields)
  on public.profiles to authenticated;
create policy "profiles are public" on public.profiles for select to anon, authenticated using (true);
create policy "members edit their own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.affiliations to anon, authenticated;
grant insert (member_id, organisation, role), update (organisation, role), delete on public.affiliations to authenticated;
create policy "affiliations follow the member's choice" on public.affiliations for select to anon, authenticated
  using (member_id = (select auth.uid()) or private.shows_field(member_id, 'affiliations'));
create policy "members add their affiliations" on public.affiliations for insert to authenticated
  with check (member_id = (select auth.uid()));
create policy "members edit their affiliations" on public.affiliations for update to authenticated
  using (member_id = (select auth.uid())) with check (member_id = (select auth.uid()));
create policy "members remove their affiliations" on public.affiliations for delete to authenticated
  using (member_id = (select auth.uid()));

create function public.member_profile(p_handle text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'handle', p.handle, 'name', p.name,
    'account_type', p.account_type, 'created_at', p.created_at
  ) || (
    select coalesce(jsonb_object_agg(f.key, f.value), '{}'::jsonb)
    from jsonb_each(jsonb_build_object(
      'current_work', p.current_work, 'bio', p.bio, 'interests', p.interests, 'skills', p.skills, 'links', p.links
    )) f
    where p.id = auth.uid() or not f.key = any (p.hidden_fields)
  ) || case when p.id = auth.uid()
      then jsonb_build_object('hidden_fields', p.hidden_fields) else '{}'::jsonb end
  from public.profiles p where p.handle = p_handle;
$$;
grant execute on function public.member_profile to anon, authenticated;

create function public.viewer_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'handle', p.handle, 'name', p.name,
    'account_type', p.account_type, 'is_moderator', p.is_moderator, 'unread', 0
  )
  from public.profiles p where p.id = auth.uid();
$$;
grant execute on function public.viewer_context to authenticated;
