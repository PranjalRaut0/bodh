-- Comments, mentions, reactions, saves, notifications.

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) <= 5000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  hidden_at timestamptz,
  constraint comment_has_text check (deleted_at is not null or char_length(btrim(body)) > 0)
);
create index comments_contribution on public.comments (contribution_id, created_at);
create index comments_author on public.comments (author_id);
create index comments_parent on public.comments (parent_id);

create table public.mentions (
  comment_id uuid not null references public.comments (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  primary key (comment_id, member_id)
);
create index mentions_member on public.mentions (member_id);

create table public.reactions (
  id bigint generated always as identity primary key,
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('insightful', 'support', 'curious')),
  created_at timestamptz not null default now(),
  unique nulls not distinct (contribution_id, comment_id, member_id, kind)
);

create table public.saves (
  member_id uuid not null references public.profiles (id) on delete cascade,
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (member_id, contribution_id)
);

create table public.notifications (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  actor_id uuid references public.profiles (id) on delete cascade,
  contribution_id uuid references public.contributions (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  data jsonb not null default '{}',
  -- Same key, same notification: used to group followed topics by day.
  group_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (member_id, group_key)
);
create index notifications_member on public.notifications (member_id, created_at desc);

create function private.notify(
  p_member uuid, p_kind text, p_contribution uuid, p_comment uuid default null,
  p_data jsonb default '{}', p_group text default null
) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (member_id, kind, actor_id, contribution_id, comment_id, data, group_key)
  select p_member, p_kind, auth.uid(), p_contribution, p_comment, p_data, p_group
  where p_member is distinct from auth.uid()
  on conflict (member_id, group_key) do nothing;
$$;

create function private.can_comment(p_id uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_read(p_id, p_member) and exists (
    select 1 from public.contributions c
    where c.id = p_id and c.published_at is not null and c.hidden_at is null
  );
$$;
grant execute on function private.can_comment to authenticated;

create function private.check_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.comments p
    where p.id = new.parent_id and p.contribution_id = new.contribution_id
  ) then
    raise exception 'The comment you are replying to is not in this discussion' using errcode = '23503';
  end if;
  return new;
end $$;
create trigger comments_check before insert on public.comments
  for each row execute function private.check_comment();

-- One notification per person per comment: mention first, then reply, then owner.
create function private.comment_added() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  insert into public.mentions (comment_id, member_id)
  select distinct new.id, p.id
  from regexp_matches(lower(new.body), '(?:^|[^a-z0-9@.])@([a-z0-9][a-z0-9-]{1,28}[a-z0-9])', 'g') m
  join public.profiles p on p.handle = m[1]
  where p.id <> new.author_id and private.can_read(new.contribution_id, p.id);

  for r in
    select member_id, min(rank) as rank from (
      select member_id, 1 as rank from public.mentions where comment_id = new.id
      union all select author_id, 2 from public.comments where id = new.parent_id
      union all select creator_id, 3 from public.contributions where id = new.contribution_id
      union all select member_id, 3 from public.project_members where project_id = new.contribution_id and role = 'lead'
    ) t where member_id <> new.author_id group by member_id
  loop
    perform private.notify(r.member_id, (array['mention', 'reply', 'comment'])[r.rank],
                           new.contribution_id, new.id);
  end loop;
  return new;
end $$;
create trigger comments_added after insert on public.comments
  for each row execute function private.comment_added();

alter table public.comments enable row level security;
alter table public.mentions enable row level security;
alter table public.reactions enable row level security;
alter table public.saves enable row level security;
alter table public.notifications enable row level security;

grant select on public.comments, public.mentions, public.reactions to anon, authenticated;
grant insert (contribution_id, parent_id, author_id, body) on public.comments to authenticated;
create policy "read with parent" on public.comments for select to anon, authenticated using (
  exists (select 1 from public.contributions c where c.id = contribution_id)
  and (hidden_at is null or author_id = (select auth.uid()) or (select private.is_moderator()))
);
create policy "members comment on published work they can read" on public.comments for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_comment(contribution_id, (select auth.uid())));

create policy "read with comment" on public.mentions for select to anon, authenticated
  using (exists (select 1 from public.comments c where c.id = comment_id));

grant insert (contribution_id, comment_id, member_id, kind), delete on public.reactions to authenticated;
create policy "read with parent" on public.reactions for select to anon, authenticated
  using (exists (select 1 from public.contributions c where c.id = contribution_id));
create policy "members react to published work they can read" on public.reactions for insert to authenticated
  with check (
    member_id = (select auth.uid()) and private.can_comment(contribution_id, (select auth.uid()))
    and (comment_id is null or exists (
      select 1 from public.comments k where k.id = comment_id and k.contribution_id = reactions.contribution_id))
  );
create policy "members withdraw reactions" on public.reactions for delete to authenticated
  using (member_id = (select auth.uid()));

grant select, insert (member_id, contribution_id), delete on public.saves to authenticated;
create policy "own saves" on public.saves for select to authenticated using (member_id = (select auth.uid()));
create policy "save what you can read" on public.saves for insert to authenticated
  with check (member_id = (select auth.uid())
              and exists (select 1 from public.contributions c where c.id = contribution_id));
create policy "remove own saves" on public.saves for delete to authenticated using (member_id = (select auth.uid()));

-- Replaced in the projects migration, once invitations exist.
create function private.can_see_notification(p_contribution uuid, p_kind text, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_contribution is null or private.can_read(p_contribution, p_member);
$$;
grant execute on function private.can_see_notification to authenticated;

grant select, update (read_at) on public.notifications to authenticated;
create policy "own notifications, while the work is readable" on public.notifications for select to authenticated
  using (member_id = (select auth.uid())
         and private.can_see_notification(contribution_id, kind, (select auth.uid())));
create policy "mark own as read" on public.notifications for update to authenticated
  using (member_id = (select auth.uid())) with check (member_id = (select auth.uid()));

create function public.delete_comment(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_contribution uuid;
begin
  update public.comments set body = '', deleted_at = now()
    where id = p_id and author_id = auth.uid() and deleted_at is null
    returning contribution_id into v_contribution;
  if v_contribution is null then raise exception 'Comment not found' using errcode = 'P0002'; end if;
  delete from public.mentions where comment_id = p_id;
  delete from public.notifications where comment_id = p_id;
  return v_contribution;
end $$;
grant execute on function public.delete_comment to authenticated;

create or replace function public.viewer_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'handle', p.handle, 'name', p.name,
    'account_type', p.account_type, 'is_moderator', p.is_moderator,
    'unread', (select count(*) from public.notifications n
               where n.member_id = p.id and n.read_at is null
                 and private.can_see_notification(n.contribution_id, n.kind, p.id))
  )
  from public.profiles p where p.id = auth.uid();
$$;
