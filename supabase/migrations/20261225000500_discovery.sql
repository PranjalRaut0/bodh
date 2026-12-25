-- Search, filters, follows.

-- Postgres' own text parser splits Devanagari words at vowel signs, so words are cut here:
-- a token is a run of letters, digits or Devanagari signs. Joiners are dropped, dandas separate.
create function private.tokens(p_text text) returns text[]
language sql immutable parallel safe set search_path = '' as $$
  select coalesce(array_agg(left(t, 60) order by n), '{}')
  from regexp_split_to_table(
    lower(translate(normalize(coalesce(p_text, ''), nfc), U&'\200C\200D', '')),
    U&'[^[:alnum:]\0900-\0963\0966-\097F]+'
  ) with ordinality as s(t, n)
  where t <> '';
$$;

create function private.lexemes(p_text text, p_weight text) returns tsvector
language sql immutable parallel safe set search_path = '' as $$
  select coalesce(string_agg('''' || t || ''':' || least(n, 16383) || p_weight, ' '), '')::tsvector
  from unnest(private.tokens(p_text)) with ordinality as s(t, n);
$$;

create function private.search_document(p_title text, p_question text, p_body text, p_fields text[], p_tags text[])
returns tsvector language sql immutable parallel safe set search_path = '' as $$
  select private.lexemes(p_title, 'A')
      || private.lexemes(array_to_string(p_tags, ' ') || ' ' || array_to_string(p_fields, ' '), 'B')
      || private.lexemes(p_question, 'B')
      || private.lexemes(p_body, 'D')
      || setweight(to_tsvector('pg_catalog.english', p_title), 'A')
      || setweight(to_tsvector('pg_catalog.english', p_question || ' ' || p_body), 'D');
$$;
grant execute on function private.tokens, private.lexemes, private.search_document to authenticated, anon;

alter table public.contributions add column search tsvector
  generated always as (private.search_document(title, question, body, fields, tags)) stored;
create index contributions_search on public.contributions using gin (search);

-- Every word must match, by prefix. Nepali attaches postpositions to the noun, so a prefix
-- finds the inflected forms, and a trailing postposition in the query itself is removed.
create function private.search_query(p_q text) returns tsquery
language sql immutable set search_path = '' as $$
  select coalesce(string_agg('''' || t || ''':*', ' & '), '')::tsquery
         || plainto_tsquery('pg_catalog.english', coalesce(p_q, ''))
  from (
    select case when char_length(stem) >= 4 then stem else w end as t
    from unnest(private.tokens(p_q)) w,
      lateral (select regexp_replace(w, '(हरू|हरु)?(लाई|बाट|को|का|की|मा|ले)$|(हरू|हरु)$', '') as stem) s
    where not (w ~ '^[a-z]+$' and to_tsvector('pg_catalog.english', w) = ''::tsvector)
  ) q;
$$;

-- Returns ids only and is not exposed by the API. explore() joins them back through RLS.
-- It exists because RLS stops the planner from using the search index directly.
create function private.search_hits(p_q text) returns table (id uuid, rank real)
language sql stable security definer set search_path = '' as $$
  select c.id, ts_rank(c.search, q) from private.search_query(p_q) q, public.contributions c
  where c.search @@ q and c.published_at is not null;
$$;
create function private.comment_count(p_id uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.comments k
  where k.contribution_id = p_id and k.deleted_at is null and k.hidden_at is null;
$$;
grant execute on function private.search_hits, private.comment_count to anon, authenticated;

-- Runs as the caller: row level security decides what can come back.
create function public.explore(
  p_q text default '', p_type public.contribution_type default null, p_field text default '',
  p_institution text default '', p_status public.contribution_status default null,
  p_since timestamptz default null, p_tag text default '', p_seeking boolean default false,
  p_sort text default 'relevance', p_limit int default 20, p_offset int default 0
) returns table (
  id uuid, type public.contribution_type, title text, excerpt text, fields text[], tags text[], seeking text,
  status public.contribution_status, visibility public.visibility, published_at timestamptz,
  author_name text, author_handle text, comment_count bigint, total bigint
) language sql stable security invoker set search_path = '' as $$
  with hits as materialized (
    select h.id, h.rank from private.search_hits(p_q) h where btrim(p_q) <> ''
  ), page as (
    select c.*, h.rank, count(*) over () as total
    from public.contributions c left join hits h on h.id = c.id
    where c.published_at is not null and c.hidden_at is null and c.visibility <> 'private'
      and (btrim(p_q) = '' or h.id is not null)
      and (p_type is null or c.type = p_type)
      and (p_field = '' or c.fields @> array[p_field])
      and (p_tag = '' or c.tags @> array[lower(p_tag)])
      and (p_status is null or c.status = p_status)
      and (p_since is null or c.published_at >= p_since)
      and (not p_seeking or c.seeking <> '')
      and (p_institution = '' or exists (
        select 1 from public.affiliations a
        where a.member_id = c.creator_id and position(lower(p_institution) in lower(a.organisation)) > 0))
    order by case when p_sort = 'relevance' then h.rank end desc nulls last, c.published_at desc
    limit least(p_limit, 50) offset greatest(p_offset, 0)
  )
  select g.id, g.type, g.title, left(coalesce(nullif(g.question, ''), g.body), 240), g.fields, g.tags, g.seeking,
    g.status, g.visibility, g.published_at, p.name, p.handle, private.comment_count(g.id), g.total
  from page g join public.profiles p on p.id = g.creator_id
  order by case when p_sort = 'relevance' then g.rank end desc nulls last, g.published_at desc;
$$;
grant execute on function public.explore to anon, authenticated;

-- Hidden profile fields are neither returned nor matched.
create function public.search_members(p_q text default '', p_institution text default '', p_limit int default 20, p_offset int default 0)
returns table (handle text, name text, account_type public.account_type, current_work text, interests text[], total bigint)
language sql stable security definer set search_path = '' as $$
  select p.handle, p.name, p.account_type,
    case when 'current_work' = any (p.hidden_fields) then '' else p.current_work end,
    case when 'interests' = any (p.hidden_fields) then '{}' else p.interests end,
    count(*) over ()
  from public.profiles p
  where (btrim(p_q) = ''
      or position(lower(btrim(p_q)) in lower(p.name)) > 0
      or position(lower(btrim(p_q, ' @')) in p.handle) > 0
      or (not 'interests' = any (p.hidden_fields) and private.tokens(array_to_string(p.interests, ' ')) @> private.tokens(p_q))
      or (not 'skills' = any (p.hidden_fields) and private.tokens(array_to_string(p.skills, ' ')) @> private.tokens(p_q)))
    and (p_institution = '' or (not 'affiliations' = any (p.hidden_fields) and exists (
      select 1 from public.affiliations a
      where a.member_id = p.id and position(lower(p_institution) in lower(a.organisation)) > 0)))
  order by p.name limit least(p_limit, 50) offset greatest(p_offset, 0);
$$;
grant execute on function public.search_members to anon, authenticated;

create table public.follows (
  member_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('field', 'tag', 'member')),
  value text not null check (char_length(value) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (member_id, kind, value)
);
create index follows_value on public.follows (kind, value);
alter table public.follows enable row level security;
grant select, insert (member_id, kind, value), delete on public.follows to authenticated;
create policy "own follows" on public.follows for all to authenticated
  using (member_id = (select auth.uid())) with check (member_id = (select auth.uid()));

-- New public work reaches followers once: one alert per followed topic per day.
create function private.announce_to_followers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.published_at is null or new.hidden_at is not null or new.visibility <> 'public'
     or (old.published_at is not null and old.visibility = 'public') then
    return new;
  end if;
  insert into public.notifications (member_id, kind, data, group_key)
  select distinct on (f.member_id) f.member_id, 'topic',
    jsonb_build_object('kind', f.kind, 'value', f.value, 'items', jsonb_build_array(new.id)),
    'topic:' || f.kind || ':' || f.value || ':' || current_date
  from public.follows f
  where f.member_id <> new.creator_id
    and ((f.kind = 'field' and f.value = any (new.fields)) or (f.kind = 'tag' and f.value = any (new.tags)))
  order by f.member_id, f.kind, f.value
  on conflict (member_id, group_key) do update
    set data = jsonb_set(notifications.data, '{items}', (notifications.data -> 'items') || (excluded.data -> 'items')),
        read_at = null, created_at = now()
    where not notifications.data -> 'items' @> (excluded.data -> 'items');
  perform private.notify(f.member_id, 'followed_member', new.id, null, '{}', 'followed:' || new.id)
    from public.follows f join public.profiles p on p.id = new.creator_id
    where f.kind = 'member' and f.value = p.id::text;
  return new;
end $$;
create trigger contributions_followers after update of published_at, visibility on public.contributions
  for each row execute function private.announce_to_followers();
