-- 0046: the Monday page gets an eight-week trend (lessons, members answering, stage moves, connections held,
-- new families) and last week's figures beside this week's. Still counts only.

create or replace function team_dashboard() returns jsonb language plpgsql stable security definer set search_path = public as $$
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
    'weeks', (select jsonb_agg(jsonb_build_object(
        'week', w::date,
        'lessons', (select count(*) from lesson_progress l join fam on fam.id = l.family_id where l.completed_at >= w and l.completed_at < w + interval '1 week'),
        'answering', (select count(distinct a.user_id) from answers a join fam on fam.id = a.family_id where a.updated_at >= w and a.updated_at < w + interval '1 week'),
        'moves', (select count(*) from family_stages s join fam on fam.id = s.family_id where s.from_at >= w and s.from_at < w + interval '1 week'
            and exists (select 1 from family_stages p where p.family_id = s.family_id and p.id < s.id)),
        'held', (select count(*) from academy_connections c join fam on fam.id = c.family_id where c.status = 'held' and c.starts_at >= w and c.starts_at < w + interval '1 week'),
        'newFamilies', (select count(*) from fam f2 join families f on f.id = f2.id where f.created_at >= w and f.created_at < w + interval '1 week')
      ) order by w) from generate_series(date_trunc('week', now()) - interval '7 weeks', date_trunc('week', now()), interval '1 week') w),
    'lastWeek', jsonb_build_object(
        'newFamilies', (select count(*) from families f where f.created_at >= week - interval '7 days' and f.created_at < week and f.name not like 'TEST %'),
        'moved', (select count(*) from family_stages s join fam on fam.id = s.family_id where s.from_at >= week - interval '7 days' and s.from_at < week
            and exists (select 1 from family_stages p where p.family_id = s.family_id and p.id < s.id)),
        'lessons', (select count(*) from lesson_progress l join fam on fam.id = l.family_id where l.completed_at >= week - interval '7 days' and l.completed_at < week)),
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
