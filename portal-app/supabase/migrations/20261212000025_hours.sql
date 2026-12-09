-- Hours: what each family's engagement allocates, stage by stage, and the time the team actually spends.
--   hour_lines    the plan: one line per piece of work (allocated hours, or a range such as 10 to 16)
--   time_entries  the team's log against a line, billable or not, marked invoiced once billed
-- The family sees its plan (what is set aside for them, stage by stage), never the log.
-- The team sees and logs time for the families they look after; the Ops lead sees all and invoices.
-- Hours only: no rates or amounts are stored here (invoices are raised in the accounts system).

create table hour_lines (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  stage text not null check (stage in ('snapshot', 'discovery', 'cornerstone', 'blueprint', 'academy', 'mantle', 'cadence')),
  item text not null check (char_length(btrim(item)) between 2 and 120),
  allocated numeric(5,1) not null check (allocated >= 0 and allocated <= 500),
  allocated_max numeric(5,1) check (allocated_max is null or allocated_max >= allocated),
  per_year boolean not null default false,
  note text not null default '' check (char_length(note) <= 300),      -- shown to the family ("plus travel")
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index hour_lines_family on hour_lines (family_id, position);

create table time_entries (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  line_id uuid references hour_lines on delete set null,
  user_id uuid not null references profiles on delete cascade,
  worked_on date not null default current_date,
  hours numeric(4,2) not null check (hours > 0 and hours <= 24),
  billable boolean not null default true,
  note text not null default '' check (char_length(note) <= 500),
  invoiced_at timestamptz,
  invoice_ref text check (invoice_ref is null or char_length(invoice_ref) <= 60),
  created_at timestamptz not null default now()
);
create index time_entries_family on time_entries (family_id, worked_on);

alter table hour_lines enable row level security;
alter table time_entries enable row level security;
revoke all on hour_lines, time_entries from anon, authenticated;

-- Who may see and change a family's hours: its advisor, and the Ops lead.
create function hours_can(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select is_advisor_of(fid) or is_ops() $$;

-- The family's own plan: what is set aside, stage by stage. No log, no notes from the team.
create function my_hours_plan() returns table (stage text, item text, allocated numeric, allocated_max numeric, per_year boolean, note text)
language sql stable security definer set search_path = public as $$
  select l.stage, l.item, l.allocated, l.allocated_max, l.per_year, l.note from hour_lines l
  where mfa_ok() and my_role() = 'family' and l.family_id = my_family_id()
  order by l.position, l.created_at
$$;

-- The team's view of one family's plan, with hours logged against each line.
create function team_hour_lines(fid uuid) returns table (
  id uuid, stage text, item text, allocated numeric, allocated_max numeric, per_year boolean, note text, pos int, logged numeric, billable numeric)
language sql stable security definer set search_path = public as $$
  select l.id, l.stage, l.item, l.allocated, l.allocated_max, l.per_year, l.note, l.position,
    coalesce((select sum(t.hours) from time_entries t where t.line_id = l.id), 0),
    coalesce((select sum(t.hours) from time_entries t where t.line_id = l.id and t.billable), 0)
  from hour_lines l where hours_can(fid) and l.family_id = fid
  order by l.position, l.created_at
$$;

create function save_hour_line(lid uuid, fid uuid, x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  if not hours_can(fid) then raise exception 'Not a family you look after.'; end if;
  if lid is null then
    insert into hour_lines (family_id, stage, item, allocated, allocated_max, per_year, note, position)
    values (fid, x->>'stage', btrim(x->>'item'), (x->>'allocated')::numeric, nullif(x->>'allocated_max', '')::numeric,
      coalesce((x->>'per_year')::boolean, false), coalesce(x->>'note', ''),
      coalesce(nullif(x->>'position', '')::int, (select coalesce(max(position), 0) + 1 from hour_lines where family_id = fid)))
    returning id into nid;
    return nid;
  end if;
  update hour_lines set stage = x->>'stage', item = btrim(x->>'item'), allocated = (x->>'allocated')::numeric,
    allocated_max = nullif(x->>'allocated_max', '')::numeric, per_year = coalesce((x->>'per_year')::boolean, false), note = coalesce(x->>'note', '')
  where id = lid and family_id = fid;
  if not found then raise exception 'No such line.'; end if;
  return lid;
end $$;

create function delete_hour_line(lid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from hour_lines l where l.id = lid and hours_can(l.family_id);
  if not found then raise exception 'No such line, or not a family you look after.'; end if;
end $$;

-- The standard plan from the client journey, for a family starting out. Children's Discovery is
-- 8 hours for every two children. Only on a family with no plan yet.
create function apply_standard_hours(fid uuid, children int default 0) returns void language plpgsql security definer set search_path = public as $$
begin
  if not hours_can(fid) then raise exception 'Not a family you look after.'; end if;
  if exists (select 1 from hour_lines where family_id = fid) then raise exception 'This family already has a plan.'; end if;
  insert into hour_lines (family_id, stage, item, allocated, allocated_max, per_year, note, position) values
    (fid, 'snapshot', 'Introductory conversation', 1.5, null, false, '', 1),
    (fid, 'snapshot', 'Legacy Snapshot conversation', 0.5, null, false, '', 2),
    (fid, 'snapshot', 'Reading your Snapshot', 2, null, false, '', 3),
    (fid, 'snapshot', 'Writing your Snapshot', 2, null, false, '', 4),
    (fid, 'snapshot', 'Presenting your Snapshot', 1, null, false, '', 5),
    (fid, 'discovery', 'Full Discovery conversation', 3, null, false, '', 6),
    (fid, 'discovery', 'Reading your Discovery', 2, null, false, '', 7),
    (fid, 'discovery', 'Writing your Discovery Report', 2, null, false, '', 8),
    (fid, 'discovery', 'Presenting your Discovery Report', 1, null, false, '', 9),
    (fid, 'discovery', 'Discovery for your spouse', 8, null, false, '', 10);
  if children > 0 then
    insert into hour_lines (family_id, stage, item, allocated, note, position)
    values (fid, 'discovery', 'Discovery for your children', 8 * ceil(children / 2.0), children || case when children = 1 then ' child' else ' children' end, 11);
  end if;
  insert into hour_lines (family_id, stage, item, allocated, allocated_max, per_year, note, position) values
    (fid, 'cornerstone', 'Cornerstone, with your family', 10, 16, false, 'plus travel', 12),
    (fid, 'blueprint', 'Drafting your Blueprint', 5, null, false, '', 13),
    (fid, 'academy', 'Quarterly check-ins', 16, null, true, '', 14),
    (fid, 'academy', 'Coordinating your specialist advisers', 20, 40, true, '', 15),
    (fid, 'mantle', 'The Mantle', 10, 16, false, 'plus travel', 16);
end $$;

-- Log time. The team member logs their own time; the Ops lead may log on anyone's behalf.
create function log_time(x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid := (x->>'family_id')::uuid; lid uuid := nullif(x->>'line_id', '')::uuid; who uuid := coalesce(nullif(x->>'user_id', '')::uuid, auth.uid()); nid uuid;
begin
  if not hours_can(fid) then raise exception 'Not a family you look after.'; end if;
  if who <> auth.uid() and not is_ops() then raise exception 'You log your own time.'; end if;
  if not exists (select 1 from profiles where id = who and role = 'advisor') then raise exception 'Time is logged by the Entruvant team.'; end if;
  if lid is not null and not exists (select 1 from hour_lines where id = lid and family_id = fid) then raise exception 'That line is not in this family''s plan.'; end if;
  insert into time_entries (family_id, line_id, user_id, worked_on, hours, billable, note)
  values (fid, lid, who, coalesce(nullif(x->>'worked_on', '')::date, current_date), (x->>'hours')::numeric,
    coalesce((x->>'billable')::boolean, true), coalesce(btrim(x->>'note'), ''))
  returning id into nid;
  return nid;
end $$;

-- Remove an entry not yet invoiced: your own, or any as the Ops lead.
create function delete_time(tid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from time_entries t where t.id = tid and t.invoiced_at is null and hours_can(t.family_id) and (t.user_id = auth.uid() or is_ops());
  if not found then raise exception 'You can remove only your own entries that are not yet invoiced.'; end if;
end $$;

create function team_time_entries(fid uuid) returns table (
  id uuid, line_id uuid, item text, user_id uuid, who text, worked_on date, hours numeric, billable boolean, note text, invoiced_at timestamptz, invoice_ref text)
language sql stable security definer set search_path = public as $$
  select t.id, t.line_id, l.item, t.user_id, p.name, t.worked_on, t.hours, t.billable, t.note, t.invoiced_at, t.invoice_ref
  from time_entries t join profiles p on p.id = t.user_id left join hour_lines l on l.id = t.line_id
  where hours_can(fid) and t.family_id = fid
  order by t.worked_on desc, t.created_at desc
$$;

-- For invoicing (Ops lead): each family's plan against time logged, and what is ready to bill.
create function hours_summary() returns table (
  family_id uuid, family_name text, stage journey_stage, allocated numeric, allocated_max numeric, logged numeric, unbilled numeric, last_worked date)
language sql stable security definer set search_path = public as $$
  select f.id, f.name, f.stage,
    coalesce((select sum(allocated) from hour_lines l where l.family_id = f.id), 0),
    coalesce((select sum(coalesce(allocated_max, allocated)) from hour_lines l where l.family_id = f.id), 0),
    coalesce((select sum(hours) from time_entries t where t.family_id = f.id), 0),
    coalesce((select sum(hours) from time_entries t where t.family_id = f.id and t.billable and t.invoiced_at is null), 0),
    (select max(worked_on) from time_entries t where t.family_id = f.id)
  from families f where is_ops() order by f.name
$$;

-- Mark billable time up to a date as invoiced, with the invoice number (Ops lead). Returns hours marked.
create function mark_invoiced(fid uuid, upto date, ref text) returns numeric language plpgsql security definer set search_path = public as $$
declare n numeric;
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  if coalesce(btrim(ref), '') = '' then raise exception 'Give the invoice number.'; end if;
  select coalesce(sum(hours), 0) into n from time_entries where family_id = fid and billable and invoiced_at is null and worked_on <= upto;
  update time_entries set invoiced_at = now(), invoice_ref = btrim(ref) where family_id = fid and billable and invoiced_at is null and worked_on <= upto;
  return n;
end $$;

revoke execute on function hours_can(uuid), my_hours_plan(), team_hour_lines(uuid), save_hour_line(uuid, uuid, jsonb), delete_hour_line(uuid),
  apply_standard_hours(uuid, int), log_time(jsonb), delete_time(uuid), team_time_entries(uuid), hours_summary(), mark_invoiced(uuid, date, text) from public, anon;
grant execute on function my_hours_plan(), team_hour_lines(uuid), save_hour_line(uuid, uuid, jsonb), delete_hour_line(uuid),
  apply_standard_hours(uuid, int), log_time(jsonb), delete_time(uuid), team_time_entries(uuid), hours_summary(), mark_invoiced(uuid, date, text) to authenticated;
