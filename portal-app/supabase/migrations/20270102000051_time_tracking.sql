-- 0051: Time tracking (builds on 0025 Hours). Hours only: still no rates or amounts.
--   * Time for the firm as well as for families (internal work: admin, sales, partners, training, travel).
--   * A timer per person that survives a refresh or a change of device; time on a task.
--   * A weekly timesheet: submit, approve or return (Ops lead).
--   * A policy (Ops lead): a daily maximum, weekends, notes required, and when timesheets lock.
--   * Time off: request, approve or decline, with a yearly allowance per person.
--   * Utilisation: capacity, time off, worked, billable, per person and per role.
--   * Invoice drafts: billable time for a period gathered into a draft, trimmed, then issued with a number.
--   * Your day: the connections you held, messages you sent and tasks you closed, to help write notes.
--   * Bookings: time planned ahead for a person (a family or the firm); offered as entries on the day; drives the forecast.
--   * Overtime: who may log it (marked, and kept outside the daily maximum).
--   * Forecast utilisation and hours budgets. Money (fees, rates, profitability) is the Finance module, later.
-- Who sees what: everyone their own time; the Ops lead everyone's. Families never see any of it.

-- ------------------------------------------------------------------ entries

alter table time_entries alter column family_id drop not null;
alter table time_entries
  add column internal text check (internal in ('admin', 'sales', 'partners', 'training', 'travel', 'giving', 'other')),
  add column task_id uuid references tasks on delete set null,
  add column connection_id uuid references academy_connections on delete set null,
  add column started_at timestamptz,
  add column ended_at timestamptz,
  add column source text not null default 'manual' check (source in ('manual', 'timer', 'timesheet', 'diary', 'booking')),
  add column overtime boolean not null default false,
  add column booking_id uuid,
  add column invoice_id uuid,
  add column updated_at timestamptz not null default now(),
  add constraint time_for_family_or_firm check ((family_id is null) = (internal is not null)),
  add constraint time_internal_not_billable check (internal is null or not billable),
  add constraint time_span check (ended_at is null or started_at is null or ended_at > started_at);
create index time_entries_user on time_entries (user_id, worked_on);

create table time_settings (
  id int primary key default 1 check (id = 1),
  lock_mode text not null default 'none' check (lock_mode in ('none', 'weekly', 'monthly')),
  lock_grace_days int not null default 3 check (lock_grace_days between 0 and 31),
  locked_before date,
  max_hours_day numeric(4,2) not null default 12 check (max_hours_day between 1 and 24),
  allow_weekends boolean not null default true,
  require_note boolean not null default false,
  week_hours numeric(4,1) not null default 37.5 check (week_hours between 1 and 80),
  leave_days numeric(4,1) not null default 25 check (leave_days between 0 and 60),
  utilisation_target numeric(4,1) not null default 70 check (utilisation_target between 0 and 100),
  updated_at timestamptz not null default now()
);
insert into time_settings (id) values (1);

-- Per person: hours a week and days of leave a year, where they differ from the policy; and whether they track time.
create table time_people (
  user_id uuid primary key references profiles on delete cascade,
  week_hours numeric(4,1) check (week_hours between 0 and 80),
  leave_days numeric(4,1) check (leave_days between 0 and 60),
  tracks boolean not null default true,
  overtime boolean not null default false
);

create table time_timers (
  user_id uuid primary key references profiles on delete cascade,
  family_id uuid references families on delete cascade,
  internal text check (internal in ('admin', 'sales', 'partners', 'training', 'travel', 'giving', 'other')),
  line_id uuid references hour_lines on delete set null,
  task_id uuid references tasks on delete set null,
  billable boolean not null default true,
  note text not null default '' check (length(note) <= 500),
  started_at timestamptz not null default now(),
  check ((family_id is null) = (internal is not null))
);

create table timesheet_weeks (
  user_id uuid not null references profiles on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  status text not null check (status in ('submitted', 'approved', 'returned')),
  submitted_at timestamptz not null default now(),
  decided_by uuid references profiles on delete set null,
  decided_at timestamptz,
  note text not null default '' check (length(note) <= 500),
  primary key (user_id, week_start)
);

create table time_off (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('holiday', 'sick', 'training', 'family', 'other')),
  starts date not null,
  ends date not null check (ends >= starts),
  half_day boolean not null default false,
  days numeric(4,1) not null check (days > 0 and days <= 60),
  note text not null default '' check (length(note) <= 300),
  status text not null default 'requested' check (status in ('requested', 'approved', 'declined', 'cancelled')),
  decided_by uuid references profiles on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index time_off_user on time_off (user_id, starts);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  period_from date not null,
  period_to date not null check (period_to >= period_from),
  status text not null default 'draft' check (status in ('draft', 'issued')),
  ref text check (ref is null or length(ref) between 1 and 60),
  note text not null default '' check (length(note) <= 500),
  created_by uuid not null references profiles,
  created_at timestamptz not null default now(),
  issued_at timestamptz
);
alter table time_entries add constraint time_invoice_fk foreign key (invoice_id) references invoices on delete set null;

-- Time planned ahead: someone booked for a family (or the firm) for some hours a day between two dates.
create table time_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  family_id uuid references families on delete cascade,
  internal text check (internal in ('admin', 'sales', 'partners', 'training', 'travel', 'giving', 'other')),
  line_id uuid references hour_lines on delete set null,
  starts date not null,
  ends date not null check (ends >= starts and ends - starts <= 366),
  hours_day numeric(4,2) not null check (hours_day > 0 and hours_day <= 12),
  note text not null default '' check (length(note) <= 300),
  created_by uuid not null references profiles,
  created_at timestamptz not null default now(),
  check ((family_id is null) = (internal is not null))
);
create index time_bookings_user on time_bookings (user_id, starts);
alter table time_entries add constraint time_booking_fk foreign key (booking_id) references time_bookings on delete set null;

alter table time_settings enable row level security;
alter table time_people enable row level security;
alter table time_timers enable row level security;
alter table timesheet_weeks enable row level security;
alter table time_off enable row level security;
alter table invoices enable row level security;
alter table time_bookings enable row level security;
revoke all on time_settings, time_people, time_timers, timesheet_weeks, time_off, invoices, time_bookings from anon, authenticated;

-- ------------------------------------------------------------------ rules

create function week_of(d date) returns date language sql immutable as $$ select (d - (extract(isodow from d)::int - 1))::date $$;

-- Before this day, time is locked (the policy's lock, or the date set by hand, whichever is later).
create function time_lock_date() returns date language sql stable security definer set search_path = public as $$
  select greatest(
    s.locked_before,
    case s.lock_mode
      when 'weekly' then week_of(current_date - s.lock_grace_days)
      when 'monthly' then date_trunc('month', current_date - s.lock_grace_days)::date
    end)
  from time_settings s where s.id = 1
$$;

-- May the caller change this entry? Their own (or any, for the Ops lead), not invoiced or in a draft,
-- not locked, and not in a week that is submitted or approved. The Ops lead may change locked time, never invoiced time.
create function time_editable(t time_entries) returns boolean language sql stable security definer set search_path = public as $$
  select is_staff()
    and (t.user_id = auth.uid() or is_ops())
    and t.invoiced_at is null and t.invoice_id is null
    and (is_ops() or (
      (time_lock_date() is null or t.worked_on >= time_lock_date())
      and not exists (select 1 from timesheet_weeks w where w.user_id = t.user_id and w.week_start = week_of(t.worked_on) and w.status in ('submitted', 'approved'))))
$$;

-- The checks every new or changed entry must pass.
create function time_check(who uuid, fid uuid, internal_ text, day date, hrs numeric, note_ text, s_at timestamptz, e_at timestamptz, skip uuid, ot boolean default false) returns void
language plpgsql stable security definer set search_path = public as $$
declare s time_settings; lock_ date := time_lock_date();
begin
  select * into s from time_settings where id = 1;
  if not is_staff() then raise exception 'Time is logged by the Entruvant team.'; end if;
  if who <> auth.uid() and not is_ops() then raise exception 'You log your own time.'; end if;
  if not exists (select 1 from profiles where id = who and role = 'advisor' and status = 'active') then raise exception 'Time is logged by the Entruvant team.'; end if;
  if fid is not null and not hours_can(fid) then raise exception 'Not a family you look after.'; end if;
  if fid is null and internal_ is null then raise exception 'Choose a family, or the kind of work for the firm.'; end if;
  if hrs is null or hrs <= 0 or hrs > 24 then raise exception 'Hours must be more than 0 and at most 24.'; end if;
  if day > current_date + 7 then raise exception 'Time cannot be logged more than a week ahead.'; end if;
  if not is_ops() and lock_ is not null and day < lock_ then raise exception 'Time before % is locked. Ask the Ops lead.', to_char(lock_, 'DD Mon YYYY'); end if;
  if not is_ops() and exists (select 1 from timesheet_weeks w where w.user_id = who and w.week_start = week_of(day) and w.status in ('submitted', 'approved')) then
    raise exception 'That week''s timesheet is submitted. Ask the Ops lead to return it.'; end if;
  if not s.allow_weekends and extract(isodow from day) in (6, 7) then raise exception 'Time is not logged at weekends under the current policy.'; end if;
  if s.require_note and btrim(coalesce(note_, '')) = '' then raise exception 'Add a note saying what the time was for.'; end if;
  if ot and not is_ops() and not coalesce((select overtime from time_people where user_id = who), false) then
    raise exception 'Overtime is not switched on for you. Ask the Ops lead.'; end if;
  if not ot and (select coalesce(sum(hours), 0) from time_entries where user_id = who and worked_on = day and not overtime and id is distinct from skip) + hrs > s.max_hours_day then
    raise exception 'That would be more than % hours on one day. Mark the extra as overtime if it is.', trim(to_char(s.max_hours_day, 'FM99.##')); end if;
  if s_at is not null and e_at is not null and exists (
    select 1 from time_entries where user_id = who and id is distinct from skip and started_at is not null and ended_at is not null
      and tstzrange(started_at, ended_at) && tstzrange(s_at, e_at)) then
    raise exception 'That overlaps time you have already logged.'; end if;
end $$;

-- Add or change an entry. x: family_id or internal, line_id, task_id, worked_on, hours, billable, note, started_at, ended_at, source, user_id (Ops lead only).
create function save_time(tid uuid, x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare old time_entries; who uuid; fid uuid := nullif(x->>'family_id', '')::uuid; int_ text := nullif(x->>'internal', '');
  lid uuid := nullif(x->>'line_id', '')::uuid; tk uuid := nullif(x->>'task_id', '')::uuid; day date := coalesce(nullif(x->>'worked_on', '')::date, current_date);
  hrs numeric := (x->>'hours')::numeric; s_at timestamptz := nullif(x->>'started_at', '')::timestamptz; e_at timestamptz := nullif(x->>'ended_at', '')::timestamptz;
  bill boolean := coalesce((x->>'billable')::boolean, true); ot boolean := coalesce((x->>'overtime')::boolean, false); nid uuid;
begin
  if fid is not null then int_ := null; end if;
  if int_ is not null then bill := false; lid := null; end if;
  if s_at is not null and e_at is not null then hrs := round(extract(epoch from (e_at - s_at)) / 3600.0, 2); day := coalesce(nullif(x->>'worked_on', '')::date, s_at::date); end if;
  if tid is null then
    who := coalesce(nullif(x->>'user_id', '')::uuid, auth.uid());
  else
    select * into old from time_entries where id = tid;
    if old.id is null or not time_editable(old) then raise exception 'This entry cannot be changed: it is invoiced, locked, in a submitted week, or not yours.'; end if;
    who := old.user_id;
  end if;
  perform time_check(who, fid, int_, day, hrs, x->>'note', s_at, e_at, tid, ot);
  if lid is not null and not exists (select 1 from hour_lines where id = lid and family_id = fid) then raise exception 'That line is not in this family''s plan.'; end if;
  if tk is not null and not exists (select 1 from tasks where id = tk and (family_id is not distinct from fid or fid is null)) then raise exception 'That task is not for this family.'; end if;
  if tid is null then
    insert into time_entries (family_id, internal, line_id, task_id, user_id, worked_on, hours, billable, note, started_at, ended_at, source, connection_id, booking_id, overtime)
    values (fid, int_, lid, tk, who, day, hrs, bill, coalesce(btrim(x->>'note'), ''), s_at, e_at,
      coalesce(nullif(x->>'source', ''), 'manual'), nullif(x->>'connection_id', '')::uuid, nullif(x->>'booking_id', '')::uuid, ot)
    returning id into nid;
    return nid;
  end if;
  update time_entries set family_id = fid, internal = int_, line_id = lid, task_id = tk, worked_on = day, hours = hrs, billable = bill,
    note = coalesce(btrim(x->>'note'), ''), started_at = s_at, ended_at = e_at, overtime = ot, updated_at = now()
  where id = tid;
  return tid;
end $$;

-- 0025's log_time now goes through the same checks.
create or replace function log_time(x jsonb) returns uuid language sql security definer set search_path = public as $$ select save_time(null, x) $$;

create or replace function delete_time(tid uuid) returns void language plpgsql security definer set search_path = public as $$
declare t time_entries;
begin
  select * into t from time_entries where id = tid;
  if t.id is null or not time_editable(t) then raise exception 'You can remove only your own entries that are not invoiced, locked or submitted.'; end if;
  delete from time_entries where id = tid;
end $$;

-- A timesheet cell: make the caller's time for this family (or firm work), line and day add up to the hours given.
-- Only the timesheet's own entry changes; time logged in other ways stays, so a cell cannot go below it.
create function set_day_hours(day date, fid uuid, internal_ text, lid uuid, hrs numeric) returns void language plpgsql security definer set search_path = public as $$
declare other numeric; own time_entries;
begin
  select coalesce(sum(hours), 0) into other from time_entries
   where user_id = auth.uid() and worked_on = day and family_id is not distinct from fid and internal is not distinct from internal_ and line_id is not distinct from lid and source <> 'timesheet';
  if hrs < other then raise exception 'There are already % hours from the timer or the day view. Change those there.', trim(to_char(other, 'FM999.##')); end if;
  select * into own from time_entries
   where user_id = auth.uid() and worked_on = day and family_id is not distinct from fid and internal is not distinct from internal_ and line_id is not distinct from lid and source = 'timesheet'
   limit 1;
  if hrs - other <= 0 then
    if own.id is not null then perform delete_time(own.id); end if;
    return;
  end if;
  perform save_time(own.id, jsonb_build_object('family_id', fid, 'internal', internal_, 'line_id', lid, 'worked_on', day, 'hours', hrs - other,
    'billable', fid is not null, 'note', coalesce(own.note, ''), 'source', 'timesheet'));
end $$;

-- The caller's time between two dates, with names. The Ops lead may ask for someone else's.
create function my_time(from_ date, to_ date, who uuid default null) returns table (
  id uuid, family_id uuid, family_name text, internal text, line_id uuid, item text, task_id uuid, task_title text, worked_on date, hours numeric,
  billable boolean, note text, started_at timestamptz, ended_at timestamptz, source text, invoiced boolean, editable boolean, overtime boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.family_id, f.name, t.internal, t.line_id, l.item, t.task_id, k.title, t.worked_on, t.hours, t.billable, t.note, t.started_at, t.ended_at, t.source,
    t.invoiced_at is not null or t.invoice_id is not null, time_editable(t), t.overtime
  from time_entries t left join families f on f.id = t.family_id left join hour_lines l on l.id = t.line_id left join tasks k on k.id = t.task_id
  where is_staff() and t.user_id = coalesce(case when is_ops() then who end, auth.uid())
    and t.worked_on between from_ and least(to_, from_ + 92)
  order by t.worked_on, t.started_at nulls last, t.created_at
$$;

-- ------------------------------------------------------------------ timer

create function my_timer() returns jsonb language sql stable security definer set search_path = public as $$
  select case when is_staff() then (
    select jsonb_build_object('familyId', t.family_id, 'familyName', f.name, 'internal', t.internal, 'lineId', t.line_id, 'item', l.item,
      'taskId', t.task_id, 'taskTitle', k.title, 'billable', t.billable, 'note', t.note, 'startedAt', t.started_at)
    from time_timers t left join families f on f.id = t.family_id left join hour_lines l on l.id = t.line_id left join tasks k on k.id = t.task_id
    where t.user_id = auth.uid()) end
$$;

-- Start a timer. A running one is stopped and saved first.
create function start_timer(x jsonb) returns void language plpgsql security definer set search_path = public as $$
declare fid uuid := nullif(x->>'family_id', '')::uuid; int_ text := nullif(x->>'internal', ''); tk uuid := nullif(x->>'task_id', '')::uuid;
begin
  if not is_staff() then raise exception 'Time is logged by the Entruvant team.'; end if;
  if tk is not null and fid is null and int_ is null then
    select family_id into fid from tasks where id = tk;
    if fid is null then int_ := 'admin'; end if;
  end if;
  if fid is null and int_ is null then raise exception 'Choose a family, or the kind of work for the firm.'; end if;
  if fid is not null and not hours_can(fid) then raise exception 'Not a family you look after.'; end if;
  if exists (select 1 from time_timers where user_id = auth.uid()) then perform stop_timer(); end if;
  insert into time_timers (user_id, family_id, internal, line_id, task_id, billable, note)
  values (auth.uid(), fid, case when fid is null then int_ end, nullif(x->>'line_id', '')::uuid, tk,
    fid is not null and coalesce((x->>'billable')::boolean, true), coalesce(btrim(x->>'note'), ''));
end $$;

-- Stop: save the time as an entry (at least a minute; a timer left over a day is capped at the day's end). Returns hours saved.
create function stop_timer(note_ text default null) returns numeric language plpgsql security definer set search_path = public as $$
declare t time_timers; e timestamptz := now(); hrs numeric;
begin
  select * into t from time_timers where user_id = auth.uid();
  if t.user_id is null then raise exception 'No timer is running.'; end if;
  if e - t.started_at > interval '12 hours' then e := t.started_at + interval '12 hours'; end if;
  if e - t.started_at < interval '1 minute' then e := t.started_at + interval '1 minute'; end if;
  delete from time_timers where user_id = auth.uid();
  perform save_time(null, jsonb_build_object('family_id', t.family_id, 'internal', t.internal, 'line_id', t.line_id, 'task_id', t.task_id,
    'billable', t.billable, 'note', coalesce(nullif(btrim(note_), ''), t.note), 'started_at', t.started_at, 'ended_at', e, 'source', 'timer'));
  hrs := round(extract(epoch from (e - t.started_at)) / 3600.0, 2);
  return hrs;
end $$;

create function discard_timer() returns void language sql security definer set search_path = public as $$
  delete from time_timers where user_id = auth.uid()
$$;

-- ------------------------------------------------------------------ your day (for notes) and suggestions from the diary

-- What the caller did on a day: connections they ran, messages they sent, tasks of theirs closed, documents they published.
create function my_work_log(day date) returns jsonb language sql stable security definer set search_path = public as $$
  select case when is_staff() then jsonb_build_object(
    'connections', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'familyId', c.family_id, 'familyName', f.name, 'who', p.name,
        'startsAt', c.starts_at, 'minutes', c.minutes, 'status', c.status,
        'logged', exists (select 1 from time_entries t where t.connection_id = c.id and t.user_id = auth.uid())) order by c.starts_at)
      from academy_connections c join families f on f.id = c.family_id join profiles p on p.id = c.member_id
      where coalesce(c.runner_id, f.advisor_id) = auth.uid() and c.starts_at::date = day and c.status in ('scheduled', 'held')), '[]'::jsonb),
    'messages', (select count(*) from messages m where m.from_user_id = auth.uid() and m.at::date = day),
    'messageFamilies', coalesce((select jsonb_agg(distinct f.name) from messages m join families f on f.id = m.family_id where m.from_user_id = auth.uid() and m.at::date = day), '[]'::jsonb),
    'tasksDone', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'title', k.title, 'familyName', f.name))
      from tasks k left join families f on f.id = k.family_id where k.assignee_id = auth.uid() and k.done_at::date = day), '[]'::jsonb),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'familyId', b.family_id, 'familyName', f.name, 'internal', b.internal,
        'lineId', b.line_id, 'item', l.item, 'hours', b.hours_day, 'note', b.note,
        'logged', exists (select 1 from time_entries t where t.booking_id = b.id and t.worked_on = day)))
      from time_bookings b left join families f on f.id = b.family_id left join hour_lines l on l.id = b.line_id
      where b.user_id = auth.uid() and day between b.starts and b.ends and extract(isodow from day) < 6), '[]'::jsonb),
    'documents', coalesce((select jsonb_agg(jsonb_build_object('target', a.target, 'action', a.action))
      from audit_events a where a.actor_id = auth.uid() and a.at::date = day and a.action in ('published_document', 'uploaded_document')), '[]'::jsonb)
  ) end
$$;

-- ------------------------------------------------------------------ timesheets: submit and approve

create function submit_week(ws date) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  if extract(isodow from ws) <> 1 then raise exception 'A week starts on a Monday.'; end if;
  if ws > week_of(current_date) then raise exception 'That week has not started.'; end if;
  if exists (select 1 from timesheet_weeks where user_id = auth.uid() and week_start = ws and status in ('submitted', 'approved')) then raise exception 'That week is already submitted.'; end if;
  insert into timesheet_weeks (user_id, week_start, status) values (auth.uid(), ws, 'submitted')
  on conflict (user_id, week_start) do update set status = 'submitted', submitted_at = now(), decided_by = null, decided_at = null, note = '';
  perform notify(p.id, auth.uid(), 'task', 'A timesheet is waiting for approval', null, null, '/advisor/hours?tab=approvals')
  from profiles p where p.role = 'advisor' and p.status = 'active' and p.team_role = 'ops' and p.id <> auth.uid();
end $$;

-- Ops lead: approve (the week locks) or return with a note (it opens again).
create function decide_week(who uuid, ws date, approve boolean, note_ text default '') returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only the Ops lead approves timesheets.'; end if;
  if not approve and btrim(coalesce(note_, '')) = '' then raise exception 'Say why it is returned.'; end if;
  update timesheet_weeks set status = case when approve then 'approved' else 'returned' end, decided_by = auth.uid(), decided_at = now(), note = coalesce(btrim(note_), '')
  where user_id = who and week_start = ws and status = 'submitted';
  if not found then raise exception 'That week is not waiting for approval.'; end if;
  perform notify(who, auth.uid(), 'task', case when approve then 'Your timesheet was approved' else 'Your timesheet was returned' end, null, null, '/advisor/time?tab=week');
end $$;

create function timesheet_weeks_list(from_ date, to_ date) returns table (user_id uuid, who text, week_start date, status text, submitted_at timestamptz, note text, hours numeric)
language sql stable security definer set search_path = public as $$
  select w.user_id, p.name, w.week_start, w.status, w.submitted_at, w.note,
    coalesce((select sum(t.hours) from time_entries t where t.user_id = w.user_id and t.worked_on between w.week_start and w.week_start + 6), 0)
  from timesheet_weeks w join profiles p on p.id = w.user_id
  where is_staff() and (w.user_id = auth.uid() or is_ops()) and w.week_start between week_of(from_) and to_
  order by w.week_start desc, p.name
$$;

-- ------------------------------------------------------------------ time off

create function working_days(a date, b date) returns int language sql immutable as $$
  select count(*)::int from generate_series(a, b, interval '1 day') d where extract(isodow from d) < 6
$$;

create function request_time_off(x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare a date := (x->>'starts')::date; b date := coalesce(nullif(x->>'ends', '')::date, (x->>'starts')::date); half boolean := coalesce((x->>'half_day')::boolean, false);
  d numeric; nid uuid; k text := x->>'kind';
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  if b < a then raise exception 'The last day is before the first.'; end if;
  if b - a > 60 then raise exception 'Ask for at most sixty days at a time.'; end if;
  d := working_days(a, b);
  if half then if a <> b then raise exception 'A half day is a single day.'; end if; d := 0.5; end if;
  if d = 0 then raise exception 'Those days are a weekend.'; end if;
  if exists (select 1 from time_off where user_id = auth.uid() and status in ('requested', 'approved') and daterange(starts, ends, '[]') && daterange(a, b, '[]')) then
    raise exception 'You already have time off on those days.'; end if;
  insert into time_off (user_id, kind, starts, ends, half_day, days, note, status)
  values (auth.uid(), k, a, b, half, d, coalesce(btrim(x->>'note'), ''), case when k = 'sick' or is_ops() then 'approved' else 'requested' end)
  returning id into nid;
  if k <> 'sick' and not is_ops() then
    perform notify(p.id, auth.uid(), 'task', 'A time off request is waiting', null, null, '/advisor/hours?tab=off')
    from profiles p where p.role = 'advisor' and p.status = 'active' and p.team_role = 'ops' and p.id <> auth.uid();
  end if;
  return nid;
end $$;

create function decide_time_off(oid uuid, approve boolean) returns void language plpgsql security definer set search_path = public as $$
declare who uuid;
begin
  if not is_ops() then raise exception 'Only the Ops lead approves time off.'; end if;
  update time_off set status = case when approve then 'approved' else 'declined' end, decided_by = auth.uid(), decided_at = now()
  where id = oid and status = 'requested' returning user_id into who;
  if who is null then raise exception 'That request is not waiting.'; end if;
  perform notify(who, auth.uid(), 'task', case when approve then 'Your time off was approved' else 'Your time off was declined' end, null, null, '/advisor/time?tab=off');
end $$;

create function cancel_time_off(oid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update time_off set status = 'cancelled' where id = oid and status in ('requested', 'approved') and (user_id = auth.uid() and starts > current_date or is_ops());
  if not found then raise exception 'Only your own time off that has not started can be cancelled.'; end if;
end $$;

-- The team's time off (who is away and when: the team plans around it). Notes only to the person and the Ops lead.
create function time_off_list(from_ date, to_ date) returns table (id uuid, user_id uuid, who text, kind text, starts date, ends date, half_day boolean, days numeric, note text, status text)
language sql stable security definer set search_path = public as $$
  select o.id, o.user_id, p.name, case when o.user_id = auth.uid() or is_ops() or o.kind <> 'sick' then o.kind else 'other' end,
    o.starts, o.ends, o.half_day, o.days, case when o.user_id = auth.uid() or is_ops() then o.note else '' end, o.status
  from time_off o join profiles p on p.id = o.user_id
  where is_staff() and o.status in ('requested', 'approved') and o.ends >= from_ and o.starts <= to_
    and (o.status = 'approved' or o.user_id = auth.uid() or is_ops())
  order by o.starts
$$;

-- Leave this calendar year: allowance, taken or booked, left. Your own, or anyone's for the Ops lead.
create function leave_balance(who uuid default null) returns jsonb language sql stable security definer set search_path = public as $$
  select case when is_staff() and (coalesce(who, auth.uid()) = auth.uid() or is_ops()) then jsonb_build_object(
    'allowance', coalesce((select leave_days from time_people where user_id = coalesce(who, auth.uid())), (select leave_days from time_settings where id = 1)),
    'used', coalesce((select sum(days) from time_off where user_id = coalesce(who, auth.uid()) and kind = 'holiday' and status = 'approved'
      and extract(year from starts) = extract(year from current_date)), 0),
    'requested', coalesce((select sum(days) from time_off where user_id = coalesce(who, auth.uid()) and kind = 'holiday' and status = 'requested'
      and extract(year from starts) = extract(year from current_date)), 0)) end
$$;

-- ------------------------------------------------------------------ utilisation

-- Per person between two dates: capacity (working days less approved time off, at their hours a week), worked, billable, for families, for the firm.
-- Everyone sees their own row; the Ops lead sees everyone's.
create function utilisation(from_ date, to_ date) returns table (user_id uuid, who text, team_role team_role, capacity numeric, time_off numeric,
  worked numeric, billable numeric, family_hours numeric, firm_hours numeric)
language sql stable security definer set search_path = public as $$
  with s as (select * from time_settings where id = 1),
  ppl as (
    select p.id, p.name, p.team_role, coalesce(tp.week_hours, s.week_hours) wh from profiles p cross join s left join time_people tp on tp.user_id = p.id
    where p.role = 'advisor' and p.status = 'active' and coalesce(tp.tracks, true) and (p.id = auth.uid() or is_ops()) and is_staff()
  )
  select p.id, p.name, p.team_role,
    round(p.wh / 5 * (working_days(from_, least(to_, from_ + 366)) - coalesce(o.d, 0)), 1),
    round(p.wh / 5 * coalesce(o.d, 0), 1),
    coalesce(sum(t.hours), 0), coalesce(sum(t.hours) filter (where t.billable), 0),
    coalesce(sum(t.hours) filter (where t.family_id is not null), 0), coalesce(sum(t.hours) filter (where t.family_id is null), 0)
  from ppl p
  left join lateral (select sum(case when o.half_day then 0.5 else working_days(greatest(o.starts, from_), least(o.ends, to_)) end) d
    from time_off o where o.user_id = p.id and o.status = 'approved' and o.ends >= from_ and o.starts <= to_) o on true
  left join time_entries t on t.user_id = p.id and t.worked_on between from_ and to_
  group by p.id, p.name, p.team_role, p.wh, o.d
  order by p.name
$$;

-- ------------------------------------------------------------------ policy (Ops lead)

create function time_policy() returns jsonb language sql stable security definer set search_path = public as $$
  select case when is_staff() then jsonb_build_object('lockMode', s.lock_mode, 'lockGraceDays', s.lock_grace_days, 'lockedBefore', s.locked_before,
    'lockDate', time_lock_date(), 'maxHoursDay', s.max_hours_day, 'allowWeekends', s.allow_weekends, 'requireNote', s.require_note,
    'weekHours', s.week_hours, 'leaveDays', s.leave_days, 'utilisationTarget', s.utilisation_target,
    'overtimeAllowed', is_ops() or coalesce((select overtime from time_people where user_id = auth.uid()), false),
    'people', case when is_ops() then coalesce((select jsonb_agg(jsonb_build_object('userId', p.id, 'name', p.name,
      'weekHours', tp.week_hours, 'leaveDays', tp.leave_days, 'tracks', coalesce(tp.tracks, true), 'overtime', coalesce(tp.overtime, false)) order by p.name)
      from profiles p left join time_people tp on tp.user_id = p.id where p.role = 'advisor' and p.status = 'active'), '[]'::jsonb) end) end
  from time_settings s where s.id = 1
$$;

create function save_time_policy(x jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only the Ops lead sets the time policy.'; end if;
  update time_settings set lock_mode = x->>'lockMode', lock_grace_days = (x->>'lockGraceDays')::int, locked_before = nullif(x->>'lockedBefore', '')::date,
    max_hours_day = (x->>'maxHoursDay')::numeric, allow_weekends = (x->>'allowWeekends')::boolean, require_note = (x->>'requireNote')::boolean,
    week_hours = (x->>'weekHours')::numeric, leave_days = (x->>'leaveDays')::numeric,
    utilisation_target = coalesce((x->>'utilisationTarget')::numeric, utilisation_target), updated_at = now()
  where id = 1;
end $$;

create function save_time_person(who uuid, x jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only the Ops lead sets this.'; end if;
  if not exists (select 1 from profiles where id = who and role = 'advisor') then raise exception 'Only for the Entruvant team.'; end if;
  insert into time_people (user_id, week_hours, leave_days, tracks, overtime)
  values (who, nullif(x->>'weekHours', '')::numeric, nullif(x->>'leaveDays', '')::numeric, coalesce((x->>'tracks')::boolean, true),
    coalesce((x->>'overtime')::boolean, false))
  on conflict (user_id) do update set week_hours = excluded.week_hours, leave_days = excluded.leave_days, tracks = excluded.tracks, overtime = excluded.overtime;
end $$;

-- ------------------------------------------------------------------ invoice drafts (Ops lead). Hours only.

create function create_invoice_draft(fid uuid, from_ date, to_ date) returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  if to_ < from_ then raise exception 'The end is before the start.'; end if;
  if not exists (select 1 from time_entries where family_id = fid and billable and invoiced_at is null and invoice_id is null and worked_on between from_ and to_) then
    raise exception 'There is no billable time to invoice in that period.'; end if;
  insert into invoices (family_id, period_from, period_to, created_by) values (fid, from_, to_, auth.uid()) returning id into nid;
  update time_entries set invoice_id = nid where family_id = fid and billable and invoiced_at is null and invoice_id is null and worked_on between from_ and to_;
  return nid;
end $$;

-- Take an entry out of a draft (it waits for the next invoice), or put it back.
create function invoice_entry(iid uuid, tid uuid, include boolean) returns void language plpgsql security definer set search_path = public as $$
declare i invoices;
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  select * into i from invoices where id = iid and status = 'draft';
  if i.id is null then raise exception 'That is not a draft.'; end if;
  update time_entries set invoice_id = case when include then iid end
  where id = tid and family_id = i.family_id and billable and invoiced_at is null and (invoice_id = iid or (include and invoice_id is null));
  if not found then raise exception 'That entry cannot be changed on this draft.'; end if;
end $$;

create function issue_invoice(iid uuid, ref_ text, note_ text default '') returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  if btrim(coalesce(ref_, '')) = '' then raise exception 'Give the invoice number from the accounts system.'; end if;
  update invoices set status = 'issued', ref = btrim(ref_), note = coalesce(btrim(note_), ''), issued_at = now() where id = iid and status = 'draft';
  if not found then raise exception 'That is not a draft.'; end if;
  update time_entries set invoiced_at = now(), invoice_ref = btrim(ref_) where invoice_id = iid;
end $$;

create function delete_invoice_draft(iid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  update time_entries set invoice_id = null where invoice_id = iid and invoiced_at is null;
  delete from invoices where id = iid and status = 'draft';
  if not found then raise exception 'That is not a draft.'; end if;
end $$;

create function invoices_list(fid uuid default null) returns table (id uuid, family_id uuid, family_name text, period_from date, period_to date, status text, ref text,
  note text, created_at timestamptz, issued_at timestamptz, hours numeric, entries bigint)
language sql stable security definer set search_path = public as $$
  select i.id, i.family_id, f.name, i.period_from, i.period_to, i.status, i.ref, i.note, i.created_at, i.issued_at,
    coalesce((select sum(t.hours) from time_entries t where t.invoice_id = i.id), 0), (select count(*) from time_entries t where t.invoice_id = i.id)
  from invoices i join families f on f.id = i.family_id
  where is_ops() and (fid is null or i.family_id = fid)
  order by i.created_at desc
$$;

-- An invoice's entries, and for a draft also the family's other billable time in the period that could be added back.
create function invoice_lines(iid uuid) returns table (id uuid, included boolean, worked_on date, who text, stage text, item text, hours numeric, note text)
language sql stable security definer set search_path = public as $$
  select t.id, t.invoice_id is not null, t.worked_on, p.name, l.stage, l.item, t.hours, t.note
  from invoices i join time_entries t on t.family_id = i.family_id join profiles p on p.id = t.user_id left join hour_lines l on l.id = t.line_id
  where is_ops() and i.id = iid
    and (t.invoice_id = iid or (i.status = 'draft' and t.invoice_id is null and t.billable and t.invoiced_at is null and t.worked_on between i.period_from and i.period_to))
  order by t.worked_on, p.name
$$;

-- 0025's quick "mark invoiced" stays for the Ops lead, now leaving anything in a draft alone.
create or replace function mark_invoiced(fid uuid, upto date, ref text) returns numeric language plpgsql security definer set search_path = public as $$
declare n numeric;
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  if coalesce(btrim(ref), '') = '' then raise exception 'Give the invoice number.'; end if;
  select coalesce(sum(hours), 0) into n from time_entries where family_id = fid and billable and invoiced_at is null and invoice_id is null and worked_on <= upto;
  update time_entries set invoiced_at = now(), invoice_ref = btrim(ref) where family_id = fid and billable and invoiced_at is null and invoice_id is null and worked_on <= upto;
  return n;
end $$;

-- 0025's family log now includes where the time came from and whether it can still be changed.
create function team_time_entries2(fid uuid) returns table (
  id uuid, line_id uuid, item text, user_id uuid, who text, worked_on date, hours numeric, billable boolean, note text, invoiced_at timestamptz, invoice_ref text,
  source text, task_title text, in_draft boolean, editable boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.line_id, l.item, t.user_id, p.name, t.worked_on, t.hours, t.billable, t.note, t.invoiced_at, t.invoice_ref,
    t.source, k.title, t.invoice_id is not null and t.invoiced_at is null, time_editable(t)
  from time_entries t join profiles p on p.id = t.user_id left join hour_lines l on l.id = t.line_id left join tasks k on k.id = t.task_id
  where hours_can(fid) and t.family_id = fid
  order by t.worked_on desc, t.created_at desc
$$;

-- ------------------------------------------------------------------ bookings (time planned ahead)

-- Anyone on the team books their own time; the Ops lead books anyone's. Everyone on the team sees the plan (hours, not money).
create function save_booking(bid uuid, x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare who uuid := coalesce(nullif(x->>'user_id', '')::uuid, auth.uid()); fid uuid := nullif(x->>'family_id', '')::uuid;
  int_ text := case when nullif(x->>'family_id', '') is null then coalesce(nullif(x->>'internal', ''), 'other') end; nid uuid;
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  if who <> auth.uid() and not is_ops() then raise exception 'You book your own time; the Ops lead books for others.'; end if;
  if not exists (select 1 from profiles where id = who and role = 'advisor' and status = 'active') then raise exception 'Only for the Entruvant team.'; end if;
  if fid is not null and not (hours_can(fid) or is_ops()) then raise exception 'Not a family you look after.'; end if;
  if bid is null then
    insert into time_bookings (user_id, family_id, internal, line_id, starts, ends, hours_day, note, created_by)
    values (who, fid, int_, nullif(x->>'line_id', '')::uuid, (x->>'starts')::date, coalesce(nullif(x->>'ends', '')::date, (x->>'starts')::date),
      (x->>'hours_day')::numeric, coalesce(btrim(x->>'note'), ''), auth.uid()) returning id into nid;
    return nid;
  end if;
  update time_bookings set family_id = fid, internal = int_, line_id = nullif(x->>'line_id', '')::uuid, starts = (x->>'starts')::date,
    ends = coalesce(nullif(x->>'ends', '')::date, (x->>'starts')::date), hours_day = (x->>'hours_day')::numeric, note = coalesce(btrim(x->>'note'), '')
  where id = bid and (user_id = auth.uid() or is_ops());
  if not found then raise exception 'No such booking, or not yours.'; end if;
  return bid;
end $$;

create function delete_booking(bid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from time_bookings where id = bid and is_staff() and (user_id = auth.uid() or is_ops());
  if not found then raise exception 'No such booking, or not yours.'; end if;
end $$;

create function bookings_list(from_ date, to_ date) returns table (id uuid, user_id uuid, who text, family_id uuid, family_name text, internal text, line_id uuid, item text,
  starts date, ends date, hours_day numeric, note text, mine boolean)
language sql stable security definer set search_path = public as $$
  select b.id, b.user_id, p.name, b.family_id, f.name, b.internal, b.line_id, l.item, b.starts, b.ends, b.hours_day, b.note, b.user_id = auth.uid() or is_ops()
  from time_bookings b join profiles p on p.id = b.user_id left join families f on f.id = b.family_id left join hour_lines l on l.id = b.line_id
  where is_staff() and b.ends >= from_ and b.starts <= to_
  order by b.starts, p.name
$$;

-- Forecast utilisation by month and person: capacity less approved time off, against booked hours and scheduled connections.
-- Everyone sees their own; the Ops lead everyone's.
create function utilisation_forecast(months int default 4) returns table (month date, user_id uuid, who text, capacity numeric, booked numeric, connections numeric)
language sql stable security definer set search_path = public as $$
  with s as (select * from time_settings where id = 1),
  ms as (select m::date m, (m + interval '1 month' - interval '1 day')::date e
    from generate_series(date_trunc('month', current_date), date_trunc('month', current_date) + make_interval(months => least(greatest(months, 1), 12) - 1), interval '1 month') m),
  ppl as (select p.id, p.name, coalesce(tp.week_hours, s.week_hours) wh
    from profiles p cross join s left join time_people tp on tp.user_id = p.id
    where p.role = 'advisor' and p.status = 'active' and coalesce(tp.tracks, true) and is_staff() and (p.id = auth.uid() or is_ops()))
  select ms.m, p.id, p.name,
    round(p.wh / 5 * (working_days(ms.m, ms.e) - coalesce((select sum(case when o.half_day then 0.5 else working_days(greatest(o.starts, ms.m), least(o.ends, ms.e)) end)
      from time_off o where o.user_id = p.id and o.status = 'approved' and o.ends >= ms.m and o.starts <= ms.e), 0)), 1),
    coalesce((select sum(b.hours_day * working_days(greatest(b.starts, ms.m), least(b.ends, ms.e))) from time_bookings b
      where b.user_id = p.id and b.ends >= ms.m and b.starts <= ms.e), 0),
    coalesce((select sum(c.minutes) / 60.0 from academy_connections c join families f on f.id = c.family_id
      where coalesce(c.runner_id, f.advisor_id) = p.id and c.status = 'scheduled' and c.starts_at::date between ms.m and ms.e), 0)
  from ms cross join ppl p
  order by ms.m, p.name
$$;

-- Hours budget by family: allocated (one-off and a year) against hours used, billable not yet invoiced, and in drafts. Ops lead.
create function hours_budgets() returns table (family_id uuid, family_name text, stage journey_stage, allocated numeric, allocated_max numeric, yearly numeric,
  used numeric, used_this_year numeric, unbilled numeric, in_draft numeric)
language sql stable security definer set search_path = public as $$
  select f.id, f.name, f.stage,
    coalesce((select sum(allocated) from hour_lines l where l.family_id = f.id and not l.per_year), 0),
    coalesce((select sum(coalesce(allocated_max, allocated)) from hour_lines l where l.family_id = f.id and not l.per_year), 0),
    coalesce((select sum(coalesce(allocated_max, allocated)) from hour_lines l where l.family_id = f.id and l.per_year), 0),
    coalesce((select sum(t.hours) from time_entries t left join hour_lines l on l.id = t.line_id where t.family_id = f.id and not coalesce(l.per_year, false)), 0),
    coalesce((select sum(t.hours) from time_entries t join hour_lines l on l.id = t.line_id where t.family_id = f.id and l.per_year and extract(year from t.worked_on) = extract(year from current_date)), 0),
    coalesce((select sum(hours) from time_entries t where t.family_id = f.id and t.billable and t.invoiced_at is null and t.invoice_id is null), 0),
    coalesce((select sum(hours) from time_entries t where t.family_id = f.id and t.invoice_id is not null and t.invoiced_at is null), 0)
  from families f where is_ops() order by f.name
$$;

-- Time by person and family for a period: worked against billable, and overtime.
create function time_by_person(from_ date, to_ date) returns table (user_id uuid, who text, family_id uuid, family_name text, internal text, worked numeric, billable numeric, overtime numeric)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, t.family_id, f.name, t.internal, sum(t.hours), coalesce(sum(t.hours) filter (where t.billable), 0),
    coalesce(sum(t.hours) filter (where t.overtime), 0)
  from time_entries t join profiles p on p.id = t.user_id left join families f on f.id = t.family_id
  where is_staff() and (t.user_id = auth.uid() or is_ops()) and t.worked_on between from_ and to_
  group by p.id, p.name, t.family_id, f.name, t.internal
  order by p.name, f.name nulls last, t.internal
$$;

create function export_my_time() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'entries', coalesce((select jsonb_agg(jsonb_build_object('day', worked_on, 'hours', hours, 'family', family_id, 'internal', internal, 'note', note) order by worked_on)
      from time_entries where user_id = auth.uid()), '[]'::jsonb),
    'time_off', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'starts', starts, 'ends', ends, 'days', days, 'status', status) order by starts)
      from time_off where user_id = auth.uid()), '[]'::jsonb))
$$;

revoke execute on function week_of(date), time_lock_date(), time_editable(time_entries), time_check(uuid, uuid, text, date, numeric, text, timestamptz, timestamptz, uuid, boolean),
  save_time(uuid, jsonb), set_day_hours(date, uuid, text, uuid, numeric), my_time(date, date, uuid), my_timer(), start_timer(jsonb), stop_timer(text), discard_timer(),
  my_work_log(date), submit_week(date), decide_week(uuid, date, boolean, text), timesheet_weeks_list(date, date), working_days(date, date),
  request_time_off(jsonb), decide_time_off(uuid, boolean), cancel_time_off(uuid), time_off_list(date, date), leave_balance(uuid), utilisation(date, date),
  time_policy(), save_time_policy(jsonb), save_time_person(uuid, jsonb), create_invoice_draft(uuid, date, date),
  invoice_entry(uuid, uuid, boolean), issue_invoice(uuid, text, text), delete_invoice_draft(uuid), invoices_list(uuid), invoice_lines(uuid),
  team_time_entries2(uuid), export_my_time(), save_booking(uuid, jsonb), delete_booking(uuid), bookings_list(date, date), utilisation_forecast(int),
  hours_budgets(), time_by_person(date, date) from public, anon;
grant execute on function week_of(date), save_time(uuid, jsonb), set_day_hours(date, uuid, text, uuid, numeric), my_time(date, date, uuid), my_timer(), start_timer(jsonb),
  stop_timer(text), discard_timer(), my_work_log(date), submit_week(date), decide_week(uuid, date, boolean, text), timesheet_weeks_list(date, date),
  request_time_off(jsonb), decide_time_off(uuid, boolean), cancel_time_off(uuid), time_off_list(date, date), leave_balance(uuid), utilisation(date, date),
  time_policy(), save_time_policy(jsonb), save_time_person(uuid, jsonb), create_invoice_draft(uuid, date, date),
  invoice_entry(uuid, uuid, boolean), issue_invoice(uuid, text, text), delete_invoice_draft(uuid), invoices_list(uuid), invoice_lines(uuid),
  team_time_entries2(uuid), export_my_time(), save_booking(uuid, jsonb), delete_booking(uuid), bookings_list(date, date), utilisation_forecast(int),
  hours_budgets(), time_by_person(date, date) to authenticated;
