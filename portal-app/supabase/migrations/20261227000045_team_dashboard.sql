-- 0045: Management dashboard (F8), first part.
-- 1. Stage history. Until now only a family's current stage was kept, so "how long has this family been in
--    Discovery?" could not be answered. From now on every move is recorded. Existing families start from the
--    last recorded move to their current stage (from the HubSpot outbox) or, failing that, when they were added.
-- 2. team_dashboard(): one Monday page of counts for the team. Counts only, never content, never amounts.
--    Every active team member (two-step) sees the company-wide counts; a family is named only to someone who
--    can already open it. Hours are for Ops only. Pipeline and conversion wait for F3 (our own records).

create table family_stages (
  id bigint generated always as identity primary key,
  family_id uuid not null references families on delete cascade,
  stage journey_stage not null,
  from_at timestamptz not null default now(),
  set_by uuid references profiles on delete set null
);
create index family_stages_family on family_stages (family_id, from_at desc);
alter table family_stages enable row level security;
revoke all on family_stages from anon, authenticated;

insert into family_stages (family_id, stage, from_at)
select f.id, f.stage, coalesce((select max(o.at) from outbox o where o.kind = 'family.stage_changed'
    and o.payload->>'family_id' = f.id::text and o.payload->>'stage' = f.stage::text), f.created_at)
  from families f;

create function record_family_stage() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into family_stages (family_id, stage, set_by) values (new.id, new.stage, auth.uid());
  end if;
  return new;
end $$;
create trigger families_stage_history after insert or update of stage on families for each row execute function record_family_stage();

-- When the current stage began.
create function stage_since(fid uuid) returns timestamptz language sql stable security definer set search_path = public as
$$ select max(from_at) from family_stages where family_id = fid $$;
revoke execute on function stage_since(uuid) from public, anon, authenticated;

-- Days in a stage after which a family is listed as needing attention. A first guess, to be set from the
-- team's answers; Academy and Cadence run for a year or more, so they have none.
create function stage_alert_days(s journey_stage) returns int language sql immutable as $$
  select case s when 'snapshot' then 30 when 'discovery' then 60 when 'cornerstone' then 45 when 'blueprint' then 45 when 'mantle' then 60 else null end
$$;

create function team_dashboard() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  today date := current_date;
  week timestamptz := now() - interval '7 days';
  month_start timestamptz := date_trunc('month', now());
  r jsonb;
begin
  if not is_staff() then raise exception 'The dashboard is for the team.'; end if;
  with fam as (
    select f.id, f.name, f.stage, stage_since(f.id) as since, can_read_family(f.id) or is_ops() as named
      from families f
     where f.name not like 'TEST %'
  ), fam_days as (
    select *, greatest(0, extract(day from now() - since))::int as days from fam
  )
  select jsonb_build_object(
    'asOf', now(),
    'families', (select count(*) from fam),
    'newThisWeek', (select count(*) from families f where f.created_at >= week and f.name not like 'TEST %'),
    'movedThisWeek', (select count(*) from family_stages s join fam on fam.id = s.family_id where s.from_at >= week
        and exists (select 1 from family_stages p where p.family_id = s.family_id and p.id < s.id)),
    'stages', (select coalesce(jsonb_agg(x order by x.ord), '[]') from (
        select e.enumsortorder as ord, e.enumlabel as stage,
               count(d.id) as families,
               (percentile_disc(0.5) within group (order by d.days)) as "medianDays",
               stage_alert_days(e.enumlabel::journey_stage) as "alertDays"
          from pg_enum e join pg_type t on t.oid = e.enumtypid and t.typname = 'journey_stage'
          left join fam_days d on d.stage::text = e.enumlabel
         group by e.enumsortorder, e.enumlabel) x),
    'needsAttention', (select coalesce(jsonb_agg(jsonb_build_object('familyId', case when named then id end, 'name', case when named then name end,
        'stage', stage, 'days', days) order by days desc), '[]')
        from fam_days where stage_alert_days(stage) is not null and days > stage_alert_days(stage)),
    'tasksOverdue', (select count(*) from tasks t join fam on fam.id = t.family_id where not t.done and t.due < today),
    'connections', jsonb_build_object(
        'thisMonth', (select count(*) from academy_connections c join fam on fam.id = c.family_id where c.starts_at >= month_start and c.starts_at < month_start + interval '1 month' and c.status <> 'cancelled'),
        'held', (select count(*) from academy_connections c join fam on fam.id = c.family_id where c.starts_at >= month_start and c.starts_at < now() and c.status = 'held'),
        'missed', (select count(*) from academy_connections c join fam on fam.id = c.family_id where c.starts_at >= month_start and c.starts_at < now() and c.status = 'missed'),
        'toRecord', (select count(*) from academy_connections c join fam on fam.id = c.family_id where c.starts_at < now() - interval '1 day' and c.status = 'scheduled')),
    'lessonsThisWeek', (select count(*) from lesson_progress l join fam on fam.id = l.family_id where l.completed_at >= week),
    'membersAnsweringThisWeek', (select count(distinct a.user_id) from answers a join fam on fam.id = a.family_id where a.updated_at >= week),
    'giving', (select jsonb_build_object(
        'strategiesDraft', count(*) filter (where g = 'draft'),
        'strategiesShared', count(*) filter (where g = 'shared'),
        'strategiesFinal', count(*) filter (where g = 'final'))
        from (select (select status from giving_strategies x where x.family_id = fam.id order by x.version desc limit 1) g from fam) latest)
      || jsonb_build_object(
        'dueDiligenceOpen', (select count(*) from dd_requests d join fam on fam.id = d.family_id where d.stage not in ('report_ready', 'withdrawn'))),
    'introductions', jsonb_build_object(
        'received', (select count(*) from introductions where status = 'received'),
        'contacted', (select count(*) from introductions where status = 'contacted'),
        'joinedLast90Days', (select count(*) from introductions where status = 'joined' and created_at >= now() - interval '90 days')),
    'specialistRequestsWaiting', (select count(*) from specialist_requests where status = 'requested'),
    'hours', case when is_ops() then jsonb_build_object(
        'loggedThisWeek', (select coalesce(sum(h.hours), 0) from time_entries h join fam on fam.id = h.family_id where h.worked_on >= today - 7),
        'billableNotInvoiced', (select coalesce(sum(h.hours), 0) from time_entries h join fam on fam.id = h.family_id where h.billable and h.invoiced_at is null)) end
  ) into r;
  return r;
end $$;
revoke execute on function team_dashboard() from public, anon;
grant execute on function team_dashboard() to authenticated;
