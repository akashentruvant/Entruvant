-- 0035: Insights (D4). The entruvant.com articles live in the portal's own code (src/insights.ts), so the
-- database only keeps who has read and saved which article, by its slug, and which article is featured.
-- A person sees their own marks. Staff see counts per article across everyone, never who read what.
-- Ops chooses the featured article.

create table insight_marks (
  user_id uuid not null references profiles on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]{1,80}$'),
  read_at timestamptz,
  saved_at timestamptz,
  primary key (user_id, slug)
);
alter table insight_marks enable row level security;
revoke all on insight_marks from anon, authenticated;

insert into app_settings (key, value) values ('featured_insight', '""') on conflict (key) do nothing;

-- Mark an article read, or save it or take it off the saved list. Family members and staff only.
create function mark_insight(slug_ text, read_ boolean, saved_ boolean) returns void language plpgsql security definer set search_path = public as $$
declare me profiles;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null or me.status <> 'active' or not mfa_ok() or me.role not in ('family', 'advisor') then raise exception 'Insights are for families and the team.'; end if;
  if slug_ !~ '^[a-z0-9-]{1,80}$' then raise exception 'Unknown article.'; end if;
  insert into insight_marks (user_id, slug, read_at, saved_at)
  values (me.id, slug_, case when read_ then now() end, case when saved_ then now() end)
  on conflict (user_id, slug) do update set
    read_at = case when read_ is null then insight_marks.read_at when read_ then coalesce(insight_marks.read_at, now()) else null end,
    saved_at = case when saved_ is null then insight_marks.saved_at when saved_ then coalesce(insight_marks.saved_at, now()) else null end;
end $$;
revoke execute on function mark_insight(text, boolean, boolean) from public, anon;
grant execute on function mark_insight(text, boolean, boolean) to authenticated;

create function my_insights() returns table (slug text, read_at timestamptz, saved_at timestamptz) language sql stable security definer set search_path = public as $$
  select m.slug, m.read_at, m.saved_at from insight_marks m where m.user_id = auth.uid() and mfa_ok()
$$;
revoke execute on function my_insights() from public, anon;
grant execute on function my_insights() to authenticated;

-- Staff: how many people have read and saved each article. Family members only, so the team's own reading does not count.
create function insight_counts() returns table (slug text, readers int, saves int) language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'advisor' and p.status = 'active') or not mfa_ok() then
    raise exception 'Reading counts are for the team.';
  end if;
  return query select m.slug, count(m.read_at)::int, count(m.saved_at)::int
    from insight_marks m join profiles p on p.id = m.user_id where p.role = 'family' group by m.slug;
end $$;
revoke execute on function insight_counts() from public, anon;
grant execute on function insight_counts() to authenticated;

create function featured_insight() returns text language sql stable security definer set search_path = public as
$$ select coalesce((select value #>> '{}' from app_settings where key = 'featured_insight'), '') $$;
revoke execute on function featured_insight() from public, anon;
grant execute on function featured_insight() to authenticated;

create function set_featured_insight(slug_ text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Operations chooses the featured article.'; end if;
  if slug_ <> '' and slug_ !~ '^[a-z0-9-]{1,80}$' then raise exception 'Unknown article.'; end if;
  update app_settings set value = to_jsonb(slug_), updated_at = now(), updated_by = auth.uid() where key = 'featured_insight';
end $$;
revoke execute on function set_featured_insight(text) from public, anon;
grant execute on function set_featured_insight(text) to authenticated;
