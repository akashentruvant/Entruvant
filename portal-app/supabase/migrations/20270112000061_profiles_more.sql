-- 0061: Fuller profiles (B22, part two).
--   For everyone: how to say your name, and the languages you speak.
--   For the team, partners and charities: areas of expertise.
--   For the team: a start date, who you report to, a LinkedIn page, and working hours as days and times, so the
--   portal can say "Outside working hours" in the viewer's own terms.
-- Families keep a short profile on purpose: no expertise, start date or reporting line is stored for them.
-- Who sees what follows 0050: anyone who may see the card sees the name pronunciation, languages, expertise,
-- start date and LinkedIn; working days and hours go where working hours already go (those close, and anyone
-- for a team member); the reporting line is for the team only.

alter table member_profiles
  add column pronunciation text not null default '' check (length(pronunciation) <= 60),
  add column languages text[] not null default '{}' check (cardinality(languages) <= 8),
  add column expertise text[] not null default '{}' check (cardinality(expertise) <= 10),
  add column start_date date,
  add column reports_to uuid references profiles on delete set null,
  add column linkedin text not null default '' check (linkedin = '' or (length(linkedin) <= 200 and linkedin ~ '^https://([a-z]{2,3}\.)?linkedin\.com/in/[A-Za-z0-9_%-]{2,100}/?$')),
  add column work_days smallint[] not null default '{}' check (work_days <@ array[1,2,3,4,5,6,7]::smallint[]),
  add column work_start time,
  add column work_end time,
  add constraint work_hours_order check (work_start is null or work_end is null or work_start < work_end);

-- Tidy a list of short labels: trimmed, no blanks or repeats, each at most 40 characters.
create function clean_labels(xs jsonb, most int) returns text[] language sql immutable set search_path = public as $$
  select coalesce((select array_agg(v order by first) from (
    select left(btrim(e), 40) as v, min(o) as first from jsonb_array_elements_text(case when jsonb_typeof(xs) = 'array' then xs else '[]'::jsonb end) with ordinality as t(e, o)
    where btrim(e) <> '' group by left(btrim(e), 40)) d), '{}')::text[]
$$;
revoke execute on function clean_labels(jsonb, int) from public, anon, authenticated;

create or replace function profile_card(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p profiles; m member_profiles; close_ boolean; staff_ boolean := is_staff(); live_status boolean; hours_ boolean;
begin
  if not can_see_card(uid) then raise exception 'Not allowed'; end if;
  select * into p from profiles where id = uid;
  select * into m from member_profiles where user_id = uid;
  close_ := card_close(uid);
  hours_ := close_ or p.role = 'advisor';
  live_status := coalesce(m.status, '') <> '' and (m.status_until is null or m.status_until >= current_date);
  return jsonb_build_object(
    'id', p.id, 'name', p.name, 'role', p.role, 'teamRole', p.team_role,
    'relation', case when close_ then p.relation end,
    'title', coalesce(m.title, ''), 'about', coalesce(m.about, ''), 'pronouns', coalesce(m.pronouns, ''),
    'pronunciation', coalesce(m.pronunciation, ''), 'languages', to_jsonb(coalesce(m.languages, '{}')),
    'expertise', case when p.role <> 'family' then to_jsonb(coalesce(m.expertise, '{}')) else '[]'::jsonb end,
    'startDate', case when p.role = 'advisor' then m.start_date end,
    'linkedin', case when p.role = 'advisor' then coalesce(m.linkedin, '') else '' end,
    'reportsTo', case when staff_ and p.role = 'advisor' and m.reports_to is not null
                      then jsonb_build_object('id', m.reports_to, 'name', name_of(m.reports_to)) end,
    'photoPath', m.photo_path,
    'status', case when live_status then m.status else '' end,
    'statusUntil', case when live_status then m.status_until end,
    'timezone', case when hours_ then coalesce(m.timezone, '') else '' end,
    'location', case when close_ then coalesce(m.location, '') else '' end,
    'workingHours', case when hours_ then coalesce(m.working_hours, '') else '' end,
    'workDays', case when hours_ then to_jsonb(coalesce(m.work_days, '{}')) else '[]'::jsonb end,
    'workStart', case when hours_ then to_char(m.work_start, 'HH24:MI') end,
    'workEnd', case when hours_ then to_char(m.work_end, 'HH24:MI') end,
    'phone', case when close_ then coalesce(m.phone, '') else '' end,
    'email', case when close_ or p.role = 'advisor' then p.email end,
    'public', case when p.id = auth.uid() then coalesce(m.public, false) end,
    'org', case
      when p.role = 'family' and (close_ or staff_) then (select name from families where id = p.family_id)
      when p.role = 'partner' then (select name from partners where id = p.partner_id)
      when p.role = 'charity' then (select name from charities where id = p.charity_id)
      when p.role = 'advisor' then 'Entruvant' end,
    'familyId', case when p.role = 'family' and (close_ or staff_) then p.family_id end,
    'badges', case when p.role = 'family' then coalesce((
      select jsonb_agg(jsonb_build_object('courseId', c.id, 'title', c.title, 'stage', c.stage, 'earnedAt', b.earned_at) order by b.earned_at)
      from course_badges b join courses c on c.id = b.course_id where b.user_id = uid), '[]'::jsonb) else '[]'::jsonb end,
    'advises', case when staff_ and p.role = 'advisor' then (select count(*) from families f where f.advisor_id = uid) end,
    'openTasks', case when staff_ and p.role = 'advisor' then (select count(*) from tasks t where t.assignee_id = uid and not t.done) end
  );
end $$;

create or replace function save_my_card(card jsonb) returns void language plpgsql security definer set search_path = public as $$
declare me profiles; tz text := trim(coalesce(card ->> 'timezone', '')); until_ date; team_ boolean; start_ date; boss uuid; ws time; we time;
  days_ smallint[]; li text := trim(coalesce(card ->> 'linkedin', ''));
begin
  select * into me from profiles where id = auth.uid() and status = 'active';
  if me.id is null or not mfa_ok() then raise exception 'Not allowed'; end if;
  team_ := me.role = 'advisor';
  if tz <> '' and not exists (select 1 from pg_timezone_names where name = tz) then raise exception 'That time zone is not recognised.'; end if;
  if length(trim(coalesce(card ->> 'about', ''))) > 280 then raise exception 'Keep the line about you to 280 characters.'; end if;
  begin
    until_ := nullif(card ->> 'statusUntil', '')::date;
    start_ := case when team_ then nullif(card ->> 'startDate', '')::date end;
    ws := case when team_ then nullif(card ->> 'workStart', '')::time end;
    we := case when team_ then nullif(card ->> 'workEnd', '')::time end;
  exception when others then raise exception 'That date or time is not valid.'; end;
  if start_ is not null and (start_ > current_date or start_ < date '1990-01-01') then raise exception 'That start date is not valid.'; end if;
  if ws is not null and we is not null and ws >= we then raise exception 'Working hours must end after they start.'; end if;
  if team_ then
    select coalesce(array_agg(distinct d::smallint order by d::smallint), '{}') into days_
      from jsonb_array_elements_text(case when jsonb_typeof(card -> 'workDays') = 'array' then card -> 'workDays' else '[]'::jsonb end) d
     where d ~ '^[1-7]$';
    boss := nullif(card ->> 'reportsTo', '')::uuid;
    if boss is not null and (boss = me.id or not exists (select 1 from profiles where id = boss and role = 'advisor' and status = 'active')) then
      raise exception 'Choose a colleague on the team.';
    end if;
    if li <> '' and li !~ '^https://([a-z]{2,3}\.)?linkedin\.com/in/[A-Za-z0-9_%-]{2,100}/?$' then raise exception 'Use the address of a LinkedIn profile, like https://www.linkedin.com/in/your-name'; end if;
  else
    days_ := '{}'; boss := null; li := '';
  end if;
  insert into member_profiles as x (user_id, about, public, title, location, timezone, phone, working_hours, pronouns, status, status_until,
    pronunciation, languages, expertise, start_date, reports_to, linkedin, work_days, work_start, work_end)
  values (me.id,
    trim(coalesce(card ->> 'about', '')),
    me.role = 'family' and coalesce((card ->> 'public')::boolean, false),
    left(trim(coalesce(card ->> 'title', '')), 80), left(trim(coalesce(card ->> 'location', '')), 80), tz,
    left(trim(coalesce(card ->> 'phone', '')), 40), left(trim(coalesce(card ->> 'workingHours', '')), 80),
    left(trim(coalesce(card ->> 'pronouns', '')), 30), left(trim(coalesce(card ->> 'status', '')), 60), until_,
    left(trim(coalesce(card ->> 'pronunciation', '')), 60),
    (clean_labels(card -> 'languages', 8))[1:8],
    case when me.role = 'family' then '{}' else (clean_labels(card -> 'expertise', 10))[1:10] end,
    start_, boss, li, days_, ws, we)
  on conflict (user_id) do update set about = excluded.about, public = excluded.public, title = excluded.title, location = excluded.location,
    timezone = excluded.timezone, phone = excluded.phone, working_hours = excluded.working_hours, pronouns = excluded.pronouns,
    status = excluded.status, status_until = excluded.status_until, pronunciation = excluded.pronunciation, languages = excluded.languages,
    expertise = excluded.expertise, start_date = excluded.start_date, reports_to = excluded.reports_to, linkedin = excluded.linkedin,
    work_days = excluded.work_days, work_start = excluded.work_start, work_end = excluded.work_end, updated_at = now();
end $$;

-- The team: who is on it, for the "Reports to" choice.
create function team_people() returns jsonb language sql stable security definer set search_path = public as $$
  select case when not is_staff() then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name)
    from profiles where role = 'advisor' and status = 'active'), '[]'::jsonb) end
$$;
revoke execute on function team_people() from public, anon;
grant execute on function team_people() to authenticated;
