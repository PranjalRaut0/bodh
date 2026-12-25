-- Abuse reports and the moderator queue.

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  reason text not null check (reason in ('spam', 'abuse', 'plagiarism', 'privacy', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index reports_one_open on public.reports (reporter_id, contribution_id, comment_id)
  nulls not distinct where status = 'open';
create index reports_status on public.reports (status, created_at desc);

-- No API role has any privilege on this table; the three functions below are the only way in.
alter table public.reports enable row level security;

create function public.report_content(p_contribution uuid, p_comment uuid, p_reason text, p_details text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_read(p_contribution, auth.uid())
     or (p_comment is not null and not exists (
       select 1 from public.comments k where k.id = p_comment and k.contribution_id = p_contribution)) then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  insert into public.reports (reporter_id, contribution_id, comment_id, reason, details)
    values (auth.uid(), p_contribution, p_comment, p_reason, left(coalesce(p_details, ''), 1000))
    on conflict do nothing;
end $$;

-- Text is included only when the work is published and public. A report on anything else
-- shows that a report exists and what the reporter wrote, not the content.
create function public.moderation_queue(p_status text default 'open') returns table (
  id uuid, reason text, details text, status text, created_at timestamptz, reporter_name text, reporter_handle text,
  contribution_id uuid, comment_id uuid, is_public boolean, title text, excerpt text, author_name text,
  author_handle text, is_hidden boolean
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_moderator() then raise exception 'Not found' using errcode = '42501'; end if;
  return query
  select r.id, r.reason, r.details, r.status, r.created_at, rp.name, rp.handle, c.id, r.comment_id, v.ok,
    case when v.ok then c.title end,
    case when v.ok then left(coalesce(k.body, nullif(c.question, ''), c.body), 400) end,
    case when v.ok then ap.name end, case when v.ok then ap.handle end,
    case when r.comment_id is null then c.hidden_at is not null else k.hidden_at is not null end
  from public.reports r
  join public.contributions c on c.id = r.contribution_id
  cross join lateral (select c.published_at is not null and c.visibility = 'public' as ok) v
  left join public.comments k on k.id = r.comment_id
  left join public.profiles rp on rp.id = r.reporter_id
  left join public.profiles ap on ap.id = coalesce(k.author_id, c.creator_id)
  where (p_status = 'open') = (r.status = 'open')
  order by r.created_at desc limit 100;
end $$;

create function public.moderate_report(p_report uuid, p_action text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.reports; v_hidden timestamptz;
begin
  if not private.is_moderator() then raise exception 'Not found' using errcode = '42501'; end if;
  select * into r from public.reports where id = p_report;
  if r.id is null then raise exception 'Report not found' using errcode = 'P0002'; end if;
  if p_action in ('resolved', 'dismissed') then
    update public.reports set status = p_action, decided_by = auth.uid(), decided_at = now() where id = r.id;
  elsif p_action in ('hide', 'unhide') then
    v_hidden := case when p_action = 'hide' then now() end;
    if r.comment_id is not null then
      update public.comments set hidden_at = v_hidden where id = r.comment_id;
    else
      update public.contributions set hidden_at = v_hidden where id = r.contribution_id;
      if p_action = 'hide' then
        insert into public.notifications (member_id, kind, contribution_id)
          select creator_id, 'hidden', id from public.contributions where id = r.contribution_id;
      end if;
    end if;
  else
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  return r.contribution_id;
end $$;

grant execute on function public.report_content, public.moderation_queue, public.moderate_report to authenticated;
