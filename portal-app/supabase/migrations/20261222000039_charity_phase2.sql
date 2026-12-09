-- Charity portal, phase 2.
--   * Impact reports: what a charity's work achieved, as outcomes ("40 beds", "1,200 meals"), never money.
--     Families that give to the charity read them; the charity writes them; staff read all.
--   * Report requests: the Giving team asks a charity for a report by a date. The charity is reminded a week
--     before; the charity and the Giving team are told once it is overdue.
--   * In-person giving: a family asks to hand over a gift, visit, or serve alongside a charity it gives to.
--     The request goes to the Giving team, who send it to the charity. The family agrees, when asking, that the
--     charity will learn its name and who is coming; photographs and publicity are off unless the family allows
--     them. Details are seen by the family, its advisor, the Giving team and that charity only.

-- ------------------------------------------------------------------ report requests and impact reports

create table charity_report_requests (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references charities on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  note text not null default '' check (length(note) <= 2000),
  due_on date not null,
  requested_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  reminded_soon_at timestamptz,
  reminded_late_at timestamptz
);

create table charity_reports (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references charities on delete cascade,
  request_id uuid references charity_report_requests on delete set null,
  title text not null check (length(trim(title)) between 1 and 160),
  period text not null default '' check (length(period) <= 80),
  summary text not null check (length(trim(summary)) between 1 and 8000),
  -- [{ "label": "Beds provided", "value": "40" }], up to eight; outcomes, not money
  outcomes jsonb not null default '[]' check (jsonb_typeof(outcomes) = 'array' and jsonb_array_length(outcomes) <= 8),
  link text not null default '' check (link = '' or link ~ '^https://[^\s]+$'),
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);
create unique index charity_reports_request on charity_reports (request_id) where request_id is not null;

alter table charity_report_requests enable row level security;
alter table charity_reports enable row level security;
revoke all on charity_report_requests, charity_reports from anon, authenticated;

create function request_charity_report(cid uuid, title_ text, due_ date, note_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare r charity_report_requests;
begin
  if not giving_team() then raise exception 'The Giving team asks for reports.'; end if;
  if not exists (select 1 from charities where id = cid) then raise exception 'No such charity.'; end if;
  if due_ is null or due_ < current_date then raise exception 'Choose a due date from today on.'; end if;
  insert into charity_report_requests (charity_id, title, note, due_on, requested_by) values (cid, trim(title_), coalesce(note_, ''), due_, auth.uid()) returning * into r;
  perform notify_charity(cid, auth.uid(), 'due', 'Entruvant has asked for an impact report', '/charity/reports');
  return r.id;
end $$;
revoke execute on function request_charity_report(uuid, text, date, text) from public, anon;
grant execute on function request_charity_report(uuid, text, date, text) to authenticated;

create function delete_report_request(rid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not giving_team() then raise exception 'The Giving team manages report requests.'; end if;
  delete from charity_report_requests q where q.id = rid and not exists (select 1 from charity_reports r where r.request_id = q.id);
  if not found then raise exception 'That request has a report already, or does not exist.'; end if;
end $$;
revoke execute on function delete_report_request(uuid) from public, anon;
grant execute on function delete_report_request(uuid) to authenticated;

-- Requests: the charity its own; the Giving team any (cid) or all (null).
create function report_requests(cid uuid) returns table (id uuid, charity_id uuid, charity_name text, title text, note text, due_on date, created_at timestamptz, report_id uuid)
language plpgsql stable security definer set search_path = public as $$
declare c uuid := my_charity_id(); gt boolean := giving_team();
begin
  if c is null and not gt then raise exception 'Report requests are for the charity and the Giving team.'; end if;
  return query select q.id, q.charity_id, ch.name, q.title, q.note, q.due_on, q.created_at, (select r.id from charity_reports r where r.request_id = q.id)
    from charity_report_requests q join charities ch on ch.id = q.charity_id
   where (c is not null and q.charity_id = c) or (c is null and gt and (cid is null or q.charity_id = cid))
   order by q.due_on;
end $$;
revoke execute on function report_requests(uuid) from public, anon;
grant execute on function report_requests(uuid) to authenticated;

create function post_charity_report(rid uuid, title_ text, period_ text, summary_ text, outcomes_ jsonb, link_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := my_charity_id(); r charity_reports; m record; o jsonb;
begin
  if c is null then raise exception 'Only the charity writes its reports.'; end if;
  if rid is not null and not exists (select 1 from charity_report_requests where id = rid and charity_id = c) then raise exception 'No such request.'; end if;
  for o in select * from jsonb_array_elements(coalesce(outcomes_, '[]')) loop
    if jsonb_typeof(o) <> 'object' or length(coalesce(o->>'label', '')) not between 1 and 80 or length(coalesce(o->>'value', '')) not between 1 and 40 then
      raise exception 'Each outcome needs a label and a value.'; end if;
    if (o->>'value') ~ '[£$€]' or (o->>'label') ~ '[£$€]' then raise exception 'Report outcomes, not amounts of money.'; end if;
  end loop;
  insert into charity_reports (charity_id, request_id, title, period, summary, outcomes, link, created_by)
  values (c, rid, trim(title_), trim(coalesce(period_, '')), trim(summary_), coalesce(outcomes_, '[]'), trim(coalesce(link_, '')), auth.uid()) returning * into r;
  for m in select p.id, p.family_id from profiles p where p.role = 'family' and p.status = 'active' and gives_to(p.family_id, c) loop
    perform notify(m.id, auth.uid(), 'document', 'An impact report from a charity you give to', m.family_id, '/family/giving/charities', '/advisor/giving');
  end loop;
  perform notify_giving_team(auth.uid(), 'document', (select name from charities where id = c) || ' sent an impact report', '/advisor/charities/' || c);
  return r.id;
end $$;
revoke execute on function post_charity_report(uuid, text, text, text, jsonb, text) from public, anon;
grant execute on function post_charity_report(uuid, text, text, text, jsonb, text) to authenticated;

-- Reports: the charity its own; donor families those of their charities; staff all.
create function charity_report_list() returns table (id uuid, charity_id uuid, charity_name text, request_id uuid, title text, period text, summary text,
  outcomes jsonb, link text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare c uuid := my_charity_id(); f uuid := my_family_id(); fam boolean := coalesce(my_role() = 'family', false);
begin
  return query select r.id, r.charity_id, ch.name, r.request_id, r.title, r.period, r.summary, r.outcomes, r.link, r.created_at
    from charity_reports r join charities ch on ch.id = r.charity_id
   where (c is not null and r.charity_id = c) or (fam and f is not null and gives_to(f, r.charity_id)) or is_staff()
   order by r.created_at desc;
end $$;
revoke execute on function charity_report_list() from public, anon;
grant execute on function charity_report_list() to authenticated;

-- ------------------------------------------------------------------ in-person giving

create table giving_visits (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  charity_id uuid not null references charities on delete cascade,
  kind text not null check (kind in ('handover', 'visit', 'serve')),
  dates date[] not null check (cardinality(dates) between 1 and 3),
  attendees uuid[] not null check (cardinality(attendees) between 1 and 20),
  needs text not null default '' check (length(needs) <= 2000),
  consent boolean not null check (consent),
  photos_ok boolean not null default false,
  status text not null default 'requested' check (status in ('requested', 'proposed', 'confirmed', 'declined', 'done', 'cancelled')),
  starts_at timestamptz,
  place text not null default '' check (length(place) <= 200),
  arrival text not null default '' check (length(arrival) <= 2000),
  charity_note text not null default '' check (length(charity_note) <= 2000),
  team_note text not null default '' check (length(team_note) <= 2000),
  sent_to_charity boolean not null default false,
  requested_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reminded_at timestamptz,
  check (status <> 'confirmed' or starts_at is not null)
);
create index giving_visits_family on giving_visits (family_id);
create index giving_visits_charity on giving_visits (charity_id);
alter table giving_visits enable row level security;
revoke all on giving_visits from anon, authenticated;

-- Tell everyone on the family's side who should know: the people coming, and the family's advisor.
create function notify_visit_family(v giving_visits, actor uuid, t text) returns void language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  foreach a in array v.attendees loop
    perform notify(a, actor, 'task', t, v.family_id, '/family/giving/charities', '/advisor/giving');
  end loop;
  perform notify((select advisor_id from families where id = v.family_id), actor, 'task', t, v.family_id, '/family/giving/charities', '/advisor/charities/' || v.charity_id);
end $$;
revoke execute on function notify_visit_family(giving_visits, uuid, text) from public, anon, authenticated;

create function request_visit(cid uuid, kind_ text, dates_ date[], attendees_ uuid[], needs_ text, consent_ boolean, photos_ok_ boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare f uuid := my_family_id(); r giving_visits;
begin
  if coalesce(my_role() = 'family', false) is false or f is null or not gives_to(f, cid) then raise exception 'You can ask to give in person to charities your family gives to.'; end if;
  if not coalesce(consent_, false) then raise exception 'Please confirm the charity will learn your name and who is coming.'; end if;
  if exists (select 1 from unnest(dates_) d where d < current_date) then raise exception 'Choose dates from today on.'; end if;
  if exists (select 1 from unnest(attendees_) a where not exists (select 1 from profiles p where p.id = a and p.family_id = f and p.role = 'family' and p.status = 'active')) then
    raise exception 'Choose people from your own family.'; end if;
  insert into giving_visits (family_id, charity_id, kind, dates, attendees, needs, consent, photos_ok, requested_by)
  values (f, cid, kind_, dates_, attendees_, coalesce(needs_, ''), true, coalesce(photos_ok_, false), auth.uid()) returning * into r;
  perform notify_giving_team(auth.uid(), 'task', name_of(auth.uid()) || ' asked to give in person', '/advisor/charities/' || cid);
  perform notify((select advisor_id from families where id = f), auth.uid(), 'task', name_of(auth.uid()) || ' asked to give in person', f, '/family/giving/charities', '/advisor/charities/' || cid);
  return r.id;
end $$;
revoke execute on function request_visit(uuid, text, date[], uuid[], text, boolean, boolean) from public, anon;
grant execute on function request_visit(uuid, text, date[], uuid[], text, boolean, boolean) to authenticated;

-- Visits as each person may see them. The charity sees a visit only once the Giving team has sent it,
-- and then the family's name and who is coming (the family agreed to that when asking).
create function visit_list() returns table (id uuid, family_id uuid, family_name text, charity_id uuid, charity_name text, kind text, dates date[],
  attendees text[], needs text, photos_ok boolean, status text, starts_at timestamptz, place text, arrival text, charity_note text, team_note text,
  sent_to_charity boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare c uuid := my_charity_id(); f uuid := my_family_id(); fam boolean := coalesce(my_role() = 'family', false); gt boolean := giving_team();
begin
  return query select v.id, case when c is null then v.family_id end, fa.name, v.charity_id, ch.name, v.kind, v.dates,
      (select coalesce(array_agg(p.name order by p.name), '{}') from profiles p where p.id = any (v.attendees)),
      v.needs, v.photos_ok, v.status, v.starts_at, v.place, v.arrival, v.charity_note,
      case when c is null then v.team_note else '' end, v.sent_to_charity, v.created_at
    from giving_visits v join families fa on fa.id = v.family_id join charities ch on ch.id = v.charity_id
   where (c is not null and v.charity_id = c and v.sent_to_charity)
      or (fam and f is not null and v.family_id = f)
      or (c is null and (gt or is_advisor_of(v.family_id)))
   order by coalesce(v.starts_at, v.dates[1]::timestamptz), v.created_at;
end $$;
revoke execute on function visit_list() from public, anon;
grant execute on function visit_list() to authenticated;

-- Giving team: send the request to the charity (with a note), or decline / cancel it.
create function send_visit_to_charity(vid uuid, note_ text) returns void language plpgsql security definer set search_path = public as $$
declare v giving_visits;
begin
  if not giving_team() then raise exception 'The Giving team arranges visits.'; end if;
  update giving_visits set status = 'proposed', sent_to_charity = true, team_note = coalesce(note_, ''), updated_at = now()
   where id = vid and status = 'requested' returning * into v;
  if v.id is null then raise exception 'Only a new request can be sent to the charity.'; end if;
  perform notify_charity(v.charity_id, auth.uid(), 'task', 'A family would like to give in person', '/charity/visits');
  perform notify_visit_family(v, auth.uid(), 'Your request to give in person has gone to the charity');
end $$;
revoke execute on function send_visit_to_charity(uuid, text) from public, anon;
grant execute on function send_visit_to_charity(uuid, text) to authenticated;

-- The charity confirms a time and place, or says it cannot host.
create function respond_visit(vid uuid, accept_ boolean, starts_ timestamptz, place_ text, arrival_ text, note_ text) returns void
language plpgsql security definer set search_path = public as $$
declare v giving_visits; c uuid := my_charity_id();
begin
  select * into v from giving_visits where id = vid;
  if c is null or v.id is null or v.charity_id <> c or not v.sent_to_charity then raise exception 'No such visit.'; end if;
  if v.status not in ('proposed', 'confirmed') then raise exception 'This visit can no longer be changed.'; end if;
  if accept_ and (starts_ is null or starts_ < now()) then raise exception 'Choose a time in the future.'; end if;
  update giving_visits set status = case when accept_ then 'confirmed' else 'declined' end, starts_at = case when accept_ then starts_ end,
    place = coalesce(place_, ''), arrival = coalesce(arrival_, ''), charity_note = coalesce(note_, ''), reminded_at = null, updated_at = now()
   where id = vid returning * into v;
  perform notify_giving_team(auth.uid(), 'task', (select name from charities where id = c) || case when accept_ then ' confirmed an in-person visit' else ' cannot host an in-person visit' end, '/advisor/charities/' || c);
  perform notify_visit_family(v, auth.uid(), case when accept_ then 'Your visit to a charity is confirmed' else 'Your visit to a charity could not be arranged' end);
end $$;
revoke execute on function respond_visit(uuid, boolean, timestamptz, text, text, text) from public, anon;
grant execute on function respond_visit(uuid, boolean, timestamptz, text, text, text) to authenticated;

-- Cancel: someone in the family or the Giving team, before it happens. Everyone involved is told.
create function cancel_visit(vid uuid) returns void language plpgsql security definer set search_path = public as $$
declare v giving_visits;
begin
  select * into v from giving_visits where id = vid;
  if v.id is null or not ((coalesce(my_role() = 'family', false) and my_family_id() = v.family_id) or giving_team()) then raise exception 'No such visit.'; end if;
  if v.status not in ('requested', 'proposed', 'confirmed') then raise exception 'This visit can no longer be cancelled.'; end if;
  update giving_visits set status = 'cancelled', updated_at = now() where id = vid returning * into v;
  if v.sent_to_charity then perform notify_charity(v.charity_id, auth.uid(), 'task', 'An in-person visit has been cancelled', '/charity/visits'); end if;
  perform notify_giving_team(auth.uid(), 'task', 'An in-person visit has been cancelled', '/advisor/charities/' || v.charity_id);
  perform notify_visit_family(v, auth.uid(), 'An in-person visit to a charity has been cancelled');
end $$;
revoke execute on function cancel_visit(uuid) from public, anon;
grant execute on function cancel_visit(uuid) to authenticated;

-- After the day: the charity or the Giving team marks it done.
create function complete_visit(vid uuid) returns void language plpgsql security definer set search_path = public as $$
declare v giving_visits;
begin
  select * into v from giving_visits where id = vid;
  if v.id is null or not (my_charity_id() = v.charity_id or giving_team()) then raise exception 'No such visit.'; end if;
  if v.status <> 'confirmed' or v.starts_at > now() then raise exception 'Only a confirmed visit that has happened can be marked done.'; end if;
  update giving_visits set status = 'done', updated_at = now() where id = vid;
end $$;
revoke execute on function complete_visit(uuid) from public, anon;
grant execute on function complete_visit(uuid) to authenticated;

-- ------------------------------------------------------------------ daily reminders

create function charity_daily_reminders() returns int language plpgsql security definer set search_path = public as $$
declare q record; v giving_visits; n int := 0;
begin
  -- report due within a week
  for q in select * from charity_report_requests r where r.due_on between current_date and current_date + 7 and r.reminded_soon_at is null
            and not exists (select 1 from charity_reports x where x.request_id = r.id) loop
    perform notify_charity(q.charity_id, null, 'due', 'An impact report is due within a week', '/charity/reports');
    update charity_report_requests set reminded_soon_at = now() where id = q.id; n := n + 1;
  end loop;
  -- report overdue
  for q in select r.*, c.name from charity_report_requests r join charities c on c.id = r.charity_id where r.due_on < current_date and r.reminded_late_at is null
            and not exists (select 1 from charity_reports x where x.request_id = r.id) loop
    perform notify_charity(q.charity_id, null, 'due', 'An impact report is overdue', '/charity/reports');
    perform notify_giving_team(null, 'due', q.name || ': an impact report is overdue', '/advisor/charities/' || q.charity_id);
    update charity_report_requests set reminded_late_at = now(), reminded_soon_at = coalesce(reminded_soon_at, now()) where id = q.id; n := n + 1;
  end loop;
  -- visit tomorrow
  for v in select * from giving_visits g where g.status = 'confirmed' and g.reminded_at is null and g.starts_at between now() and now() + interval '36 hours' loop
    perform notify_charity(v.charity_id, null, 'due', 'An in-person visit is coming up', '/charity/visits');
    perform notify_visit_family(v, null, 'Your visit to a charity is coming up');
    update giving_visits set reminded_at = now() where id = v.id; n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function charity_daily_reminders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('charity-daily-reminders', '23 7 * * *', 'select public.charity_daily_reminders()');
  end if;
end $$;
