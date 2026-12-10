-- 0044: Trusted partners (D5): a firm is shown to families only when what the page says about it is true.
-- The family page heads the list "Firms we have met and checked" and, under a firm with no relationship text,
-- says "Entruvant has no commercial relationship with this firm". Before this, a firm saved with no check date,
-- or with the relationship box simply left empty, was shown with those words all the same, and a check from
-- years ago still read as checked. Now:
--   * the relationship must be stated: null means "not stated yet"; '' means "we have none" (an explicit choice);
--   * a firm needs a check date that is not in the future;
--   * a check is due again after 12 months (Ops is reminded each Monday) and the firm is hidden from families
--     once the check is more than 18 months old, until it is checked again.
-- Staff still see every firm, with the reason one is hidden.

alter table specialists alter column commercial drop not null;
alter table specialists alter column commercial drop default;

create function specialist_listed(s specialists) returns boolean language sql stable set search_path = public as $$
  select s.active and s.commercial is not null and s.checked_on is not null
     and s.checked_on <= current_date and s.checked_on > current_date - interval '18 months'
$$;
revoke execute on function specialist_listed(specialists) from public, anon;

create or replace function specialist_directory() returns setof specialists language plpgsql stable security definer set search_path = public as $$
declare me profiles;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null or me.status <> 'active' or not mfa_ok() or me.role not in ('family', 'advisor') then return; end if;
  return query select * from specialists s where me.role = 'advisor' or specialist_listed(s) order by s.area, lower(s.name);
end $$;

create or replace function save_specialist(sid uuid, name_ text, area_ text, summary_ text, asked_for_ text[], location_ text, website_ text,
  commercial_ text, checked_on_ date, active_ boolean) returns uuid language plpgsql security definer set search_path = public as $$
declare r specialists;
begin
  if not is_ops() then raise exception 'Only Operations edits the specialist list.'; end if;
  if checked_on_ > current_date then raise exception 'The check date cannot be in the future.'; end if;
  if sid is null then
    insert into specialists (name, area, summary, asked_for, location, website, commercial, checked_on, active)
    values (trim(name_), area_, coalesce(summary_, ''), coalesce(asked_for_, '{}'), coalesce(location_, ''), coalesce(website_, ''), trim(commercial_), checked_on_, coalesce(active_, true))
    returning * into r;
  else
    update specialists set name = trim(name_), area = area_, summary = coalesce(summary_, ''), asked_for = coalesce(asked_for_, '{}'), location = coalesce(location_, ''),
      website = coalesce(website_, ''), commercial = trim(commercial_), checked_on = checked_on_, active = coalesce(active_, true), updated_at = now()
     where id = sid returning * into r;
    if r.id is null then raise exception 'No such specialist.'; end if;
  end if;
  return r.id;
end $$;

-- Asking for an introduction: only to a firm the family can see.
create or replace function request_specialist(sid uuid, need_ text, share_journey_ boolean, commercial_seen_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare me profiles; s specialists; r specialist_requests; ops record; adv uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.role is distinct from 'family' or me.status <> 'active' or not mfa_ok() then raise exception 'Only family members ask for introductions.'; end if;
  select * into s from specialists where id = sid;
  if s.id is null or not specialist_listed(s) then raise exception 'This specialist is not available.'; end if;
  if s.commercial <> '' and coalesce(commercial_seen_, '') <> s.commercial then raise exception 'Please read how Entruvant works with this firm first.'; end if;
  if exists (select 1 from specialist_requests where specialist_id = sid and user_id = me.id and status = 'requested') then
    raise exception 'You have already asked for this introduction. We will be in touch.';
  end if;
  insert into specialist_requests (specialist_id, family_id, user_id, need, share_journey, commercial_seen)
  values (sid, me.family_id, me.id, trim(need_), coalesce(share_journey_, false), s.commercial) returning * into r;
  for ops in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' loop
    perform notify(ops.id, me.id, 'request', me.name || ' asked for an introduction', me.family_id, '/family/specialists', '/advisor/specialists');
  end loop;
  select advisor_id into adv from families where id = me.family_id;
  if adv is not null and not exists (select 1 from profiles where id = adv and team_role = 'ops') then
    perform notify(adv, me.id, 'request', me.name || ' asked for an introduction', me.family_id, '/family/specialists', '/advisor/specialists');
  end if;
  return r.id;
end $$;

-- Monday reminder to Ops: firms shown to families whose check is 12 months old or more, and firms switched on
-- but hidden because something is missing. Says how many, never which.
create function run_specialist_recheck(today date default current_date) returns int language plpgsql security definer set search_path = public as $$
declare n int; ops record;
begin
  select count(*) into n from specialists s
   where s.active and (not specialist_listed(s) or s.checked_on <= today - interval '12 months');
  if n > 0 then
    for ops in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' loop
      perform notify(ops.id, null, 'due', n || case when n = 1 then ' trusted partner needs' else ' trusted partners need' end || ' checking', null, '/family', '/advisor/specialists');
    end loop;
  end if;
  return n;
end $$;
revoke execute on function run_specialist_recheck(date) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('specialist-recheck', '23 8 * * 1', $job$ select public.run_specialist_recheck() $job$);
  end if;
end $$;
