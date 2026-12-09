-- Academy: the monthly connection (entruvant.com, "The Academy").
-- Each participant has a standing monthly appointment in their name, scheduled for the year. Before it they
-- note what has moved, what has stalled and where they want help; afterwards whoever ran it records progress.
-- A year of these records is the evidence for The Mantle review.
--
-- Who sees what:
--   the participant: their own connections, agenda, prep, and the notes written for them. Never private notes.
--   others in their family: nothing (a connection is personal, like a private message).
--   the family's advisor, and whoever runs the connection (for example a facilitator): everything.
--   other staff, partners, charities: nothing.
-- The table is closed; everything goes through the functions below.

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('task', 'message', 'comment', 'document', 'community', 'due', 'request', 'academy'));

create table academy_connections (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  member_id uuid not null references profiles on delete cascade,
  -- Who runs it. Unset: the family's advisor.
  runner_id uuid references profiles on delete set null,
  starts_at timestamptz not null,
  minutes int not null default 60 check (minutes between 15 and 240),
  place text not null default '' check (length(place) <= 200),
  join_url text not null default '' check (join_url = '' or join_url ~ '^https://'),
  status text not null default 'scheduled' check (status in ('scheduled', 'held', 'missed', 'cancelled')),
  agenda jsonb not null default '[]' check (jsonb_typeof(agenda) = 'array' and jsonb_array_length(agenda) <= 8),
  -- Written by the participant before the connection.
  prep_moved text not null default '' check (length(prep_moved) <= 2000),
  prep_stalled text not null default '' check (length(prep_stalled) <= 2000),
  prep_help text not null default '' check (length(prep_help) <= 2000),
  prep_at timestamptz,
  -- Written by whoever ran it.
  progress text check (progress in ('on_track', 'some_progress', 'stalled')),
  shared_notes text not null default '' check (length(shared_notes) <= 4000),
  private_notes text not null default '' check (length(private_notes) <= 4000),
  next_steps text not null default '' check (length(next_steps) <= 2000),
  development text not null default '' check (length(development) <= 500),
  recorded_at timestamptz,
  recorded_by uuid references profiles on delete set null,
  reminded_at timestamptz,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on academy_connections (member_id, starts_at);
create index on academy_connections (family_id, starts_at);
create index on academy_connections (runner_id, starts_at);
alter table academy_connections enable row level security;
revoke all on academy_connections from anon, authenticated;

-- May the caller run (and read everything about) this connection?
create function can_run_connection(cid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(is_staff() and exists (
    select 1 from academy_connections c where c.id = cid and (is_advisor_of(c.family_id) or c.runner_id = auth.uid())), false)
$$;
revoke execute on function can_run_connection(uuid) from public, anon;
grant execute on function can_run_connection(uuid) to authenticated;

create function connection_runner(c academy_connections) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(c.runner_id, (select advisor_id from families where id = c.family_id))
$$;
revoke execute on function connection_runner(academy_connections) from public, anon, authenticated;

-- Agenda: up to eight short lines of text.
create function clean_agenda(a jsonb) returns jsonb language sql immutable set search_path = public as $$
  select coalesce((select jsonb_agg(left(btrim(x), 200)) from jsonb_array_elements_text(coalesce(a, '[]')) x where btrim(x) <> ''), '[]')
$$;

-- The family's advisor schedules a participant's year: n monthly connections from the first date.
create function schedule_connections(member uuid, first_at timestamptz, minutes_ int default 60, place_ text default '',
  join_url_ text default '', runner uuid default null, n int default 12) returns int
language plpgsql security definer set search_path = public as $$
declare fam uuid; i int;
begin
  select family_id into fam from profiles where id = member and role = 'family' and status in ('active', 'invited');
  if fam is null or not coalesce(is_advisor_of(fam), false) then raise exception 'Only the family''s advisor can schedule connections'; end if;
  if n < 1 or n > 12 then raise exception 'Schedule between 1 and 12 connections'; end if;
  if runner is not null and not exists (select 1 from profiles where id = runner and role = 'advisor' and status = 'active') then
    raise exception 'Connections are run by the Entruvant team';
  end if;
  for i in 0 .. n - 1 loop
    insert into academy_connections (family_id, member_id, runner_id, starts_at, minutes, place, join_url, created_by)
    values (fam, member, runner, first_at + make_interval(months => i), coalesce(minutes_, 60), coalesce(place_, ''), coalesce(join_url_, ''), auth.uid());
  end loop;
  perform notify(member, auth.uid(), 'academy', 'Your monthly connections are scheduled for the year', fam, '/family/academy', '/advisor/academy');
  return n;
end $$;
revoke execute on function schedule_connections(uuid, timestamptz, int, text, text, uuid, int) from public, anon;
grant execute on function schedule_connections(uuid, timestamptz, int, text, text, uuid, int) to authenticated;

-- Move, cancel, reassign or set the agenda. Advisor or runner.
create function update_connection(cid uuid, x jsonb) returns void language plpgsql security definer set search_path = public as $$
declare c academy_connections; moved boolean;
begin
  if not can_run_connection(cid) then raise exception 'Not allowed'; end if;
  select * into c from academy_connections where id = cid;
  if x ? 'runner_id' and nullif(x ->> 'runner_id', '') is not null
     and not exists (select 1 from profiles where id = (x ->> 'runner_id')::uuid and role = 'advisor' and status = 'active') then
    raise exception 'Connections are run by the Entruvant team';
  end if;
  if x ? 'status' and x ->> 'status' not in ('scheduled', 'cancelled') then raise exception 'Record a connection to mark it held or missed'; end if;
  moved := x ? 'starts_at' and (x ->> 'starts_at')::timestamptz <> c.starts_at;
  update academy_connections set
    starts_at = case when x ? 'starts_at' then (x ->> 'starts_at')::timestamptz else starts_at end,
    minutes = case when x ? 'minutes' then (x ->> 'minutes')::int else minutes end,
    place = case when x ? 'place' then coalesce(x ->> 'place', '') else place end,
    join_url = case when x ? 'join_url' then coalesce(x ->> 'join_url', '') else join_url end,
    runner_id = case when x ? 'runner_id' then nullif(x ->> 'runner_id', '')::uuid else runner_id end,
    status = case when x ? 'status' then x ->> 'status' else status end,
    agenda = case when x ? 'agenda' then clean_agenda(x -> 'agenda') else agenda end,
    reminded_at = case when moved then null else reminded_at end,
    updated_at = now()
  where id = cid;
  if moved then
    perform notify(c.member_id, auth.uid(), 'academy', 'Your monthly connection has moved', c.family_id, '/family/academy', '/advisor/academy');
  elsif x ->> 'status' = 'cancelled' and c.status <> 'cancelled' then
    perform notify(c.member_id, auth.uid(), 'academy', 'A monthly connection has been cancelled', c.family_id, '/family/academy', '/advisor/academy');
  end if;
end $$;
revoke execute on function update_connection(uuid, jsonb) from public, anon;
grant execute on function update_connection(uuid, jsonb) to authenticated;

-- The participant prepares: what has moved, what has stalled, where they would like help.
create function save_connection_prep(cid uuid, moved_ text, stalled_ text, help_ text) returns void
language plpgsql security definer set search_path = public as $$
declare c academy_connections; first_time boolean;
begin
  select * into c from academy_connections where id = cid;
  if c.id is null or c.member_id is distinct from auth.uid() or not coalesce(is_member_of(c.family_id), false) then raise exception 'Not allowed'; end if;
  if c.status <> 'scheduled' then raise exception 'This connection has already taken place'; end if;
  first_time := c.prep_at is null;
  update academy_connections set prep_moved = coalesce(moved_, ''), prep_stalled = coalesce(stalled_, ''), prep_help = coalesce(help_, ''),
    prep_at = now(), updated_at = now() where id = cid;
  if first_time then
    perform notify(connection_runner(c), auth.uid(), 'academy', name_of(auth.uid()) || ' has prepared for their monthly connection',
      c.family_id, '/family/academy', '/advisor/families/' || c.family_id || '?tab=academy');
  end if;
end $$;
revoke execute on function save_connection_prep(uuid, text, text, text) from public, anon;
grant execute on function save_connection_prep(uuid, text, text, text) to authenticated;

-- Afterwards: held or missed, progress, notes for the participant, private notes, next steps, development chosen.
create function record_connection(cid uuid, x jsonb) returns void language plpgsql security definer set search_path = public as $$
declare c academy_connections; st text := x ->> 'status';
begin
  if not can_run_connection(cid) then raise exception 'Not allowed'; end if;
  if st not in ('held', 'missed') then raise exception 'A connection is recorded as held or missed'; end if;
  select * into c from academy_connections where id = cid;
  if c.starts_at > now() + interval '1 day' then raise exception 'Record a connection once it has taken place'; end if;
  update academy_connections set
    status = st,
    progress = case when st = 'held' then nullif(x ->> 'progress', '') else null end,
    shared_notes = coalesce(x ->> 'shared_notes', ''),
    private_notes = coalesce(x ->> 'private_notes', ''),
    next_steps = coalesce(x ->> 'next_steps', ''),
    development = coalesce(x ->> 'development', ''),
    recorded_at = now(), recorded_by = auth.uid(), updated_at = now()
  where id = cid;
  if c.recorded_at is null and (coalesce(x ->> 'shared_notes', '') <> '' or coalesce(x ->> 'next_steps', '') <> '') then
    perform notify(c.member_id, auth.uid(), 'academy', 'Notes from your monthly connection are ready', c.family_id, '/family/academy', '/advisor/academy');
  end if;
end $$;
revoke execute on function record_connection(uuid, jsonb) from public, anon;
grant execute on function record_connection(uuid, jsonb) to authenticated;

-- The participant's own connections. No private notes, nothing cancelled.
create function my_connections() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'family_id', c.family_id, 'member_id', c.member_id, 'runner_name', name_of(connection_runner(c)),
    'starts_at', c.starts_at, 'minutes', c.minutes, 'place', c.place, 'join_url', c.join_url, 'status', c.status, 'agenda', c.agenda,
    'prep_moved', c.prep_moved, 'prep_stalled', c.prep_stalled, 'prep_help', c.prep_help, 'prep_at', c.prep_at,
    'progress', c.progress, 'shared_notes', c.shared_notes, 'next_steps', c.next_steps, 'development', c.development, 'recorded_at', c.recorded_at
  ) order by c.starts_at), '[]')
  from academy_connections c
  where c.member_id = auth.uid() and is_member_of(c.family_id) and c.status <> 'cancelled'
$$;
revoke execute on function my_connections() from public, anon;
grant execute on function my_connections() to authenticated;

-- Staff: every connection the caller may run, for one family or all of them.
create function staff_connections(fid uuid default null) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'family_id', c.family_id, 'family_name', f.name, 'member_id', c.member_id, 'member_name', name_of(c.member_id),
    'runner_id', c.runner_id, 'runner_name', name_of(connection_runner(c)),
    'starts_at', c.starts_at, 'minutes', c.minutes, 'place', c.place, 'join_url', c.join_url, 'status', c.status, 'agenda', c.agenda,
    'prep_moved', c.prep_moved, 'prep_stalled', c.prep_stalled, 'prep_help', c.prep_help, 'prep_at', c.prep_at,
    'progress', c.progress, 'shared_notes', c.shared_notes, 'private_notes', c.private_notes, 'next_steps', c.next_steps,
    'development', c.development, 'recorded_at', c.recorded_at
  ) order by c.starts_at), '[]')
  from academy_connections c join families f on f.id = c.family_id
  where is_staff() and (fid is null or c.family_id = fid) and (is_advisor_of(c.family_id) or c.runner_id = auth.uid())
$$;
revoke execute on function staff_connections(uuid) from public, anon;
grant execute on function staff_connections(uuid) to authenticated;

-- For the data export.
create function export_my_connections() returns jsonb language sql stable security definer set search_path = public as $$
  select my_connections()
$$;
revoke execute on function export_my_connections() from public, anon;
grant execute on function export_my_connections() to authenticated;

-- Daily: the day before, the participant and whoever runs it hear that it is tomorrow. "Tomorrow" is UTC.
create function run_connection_reminders(today date default (now() at time zone 'utc')::date) returns int
language plpgsql security definer set search_path = public as $$
declare c academy_connections; n int := 0;
begin
  for c in select * from academy_connections
           where status = 'scheduled' and reminded_at is null and (starts_at at time zone 'utc')::date = today + 1 loop
    update academy_connections set reminded_at = now() where id = c.id;
    perform notify(c.member_id, null, 'academy',
      case when c.prep_at is null then 'Your monthly connection is tomorrow: a few minutes to prepare' else 'Your monthly connection is tomorrow' end,
      c.family_id, '/family/academy', '/advisor/academy');
    perform notify(connection_runner(c), null, 'academy', 'Monthly connection tomorrow with ' || name_of(c.member_id),
      c.family_id, '/family/academy', '/advisor/families/' || c.family_id || '?tab=academy');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function run_connection_reminders(date) from public, anon, authenticated;

-- Hosted database only: every morning at 07:47 UTC, after the due-date alerts.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('connection-reminders', '47 7 * * *', $job$ select public.run_connection_reminders() $job$);
  end if;
end $$;
