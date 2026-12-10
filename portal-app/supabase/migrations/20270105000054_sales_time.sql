-- 0054 Sales time: which prospect the time was for, and the step of the sale.
--   * Time for the firm's sales can name a HubSpot deal (its id and name only: never amounts or notes) or a portal introduction,
--     and a step: research, outreach, meetings, proposal, follow-up, admin.
--   * sales_time() adds it up per prospect, so the team can see how long it takes to turn a prospect into a family.
--     You see your own; the Ops lead sees everyone's. Hours only, never rates or amounts.

alter table time_entries
  add column deal_ref text check (deal_ref ~ '^[0-9]{1,30}$'),
  add column deal_name text check (length(deal_name) between 1 and 200),
  add column intro_id uuid references introductions on delete set null,
  add column sales_step text check (sales_step in ('research', 'outreach', 'meeting', 'proposal', 'follow_up', 'admin')),
  add constraint time_prospect_is_sales check ((deal_ref is null and intro_id is null and sales_step is null) or internal = 'sales'),
  add constraint time_deal_name_with_ref check (deal_name is null or deal_ref is not null);
create index time_entries_deal on time_entries (deal_ref) where deal_ref is not null;
create index time_entries_intro on time_entries (intro_id) where intro_id is not null;

alter table time_timers
  add column deal_ref text check (deal_ref ~ '^[0-9]{1,30}$'),
  add column deal_name text check (length(deal_name) between 1 and 200),
  add column intro_id uuid references introductions on delete set null,
  add column sales_step text check (sales_step in ('research', 'outreach', 'meeting', 'proposal', 'follow_up', 'admin')),
  add check ((deal_ref is null and intro_id is null and sales_step is null) or internal = 'sales');

create or replace function save_time(tid uuid, x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare old time_entries; who uuid; fid uuid := nullif(x->>'family_id', '')::uuid; int_ text := nullif(x->>'internal', '');
  lid uuid := nullif(x->>'line_id', '')::uuid; tk uuid := nullif(x->>'task_id', '')::uuid; day date := coalesce(nullif(x->>'worked_on', '')::date, current_date);
  hrs numeric := (x->>'hours')::numeric; s_at timestamptz := nullif(x->>'started_at', '')::timestamptz; e_at timestamptz := nullif(x->>'ended_at', '')::timestamptz;
  bill boolean := coalesce((x->>'billable')::boolean, true); ot boolean := coalesce((x->>'overtime')::boolean, false); nid uuid;
  dref text := nullif(btrim(x->>'deal_ref'), ''); dname text := nullif(btrim(x->>'deal_name'), ''); iid uuid := nullif(x->>'intro_id', '')::uuid;
  step text := nullif(x->>'sales_step', '');
begin
  if fid is not null then int_ := null; end if;
  if int_ is not null then bill := false; lid := null; end if;
  if int_ is distinct from 'sales' then dref := null; dname := null; iid := null; step := null; end if;
  if dref is null then dname := null; end if;
  if iid is not null and not exists (select 1 from introductions where id = iid) then raise exception 'That introduction is not in the portal.'; end if;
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
    insert into time_entries (family_id, internal, line_id, task_id, user_id, worked_on, hours, billable, note, started_at, ended_at, source, connection_id, booking_id, overtime, deal_ref, deal_name, intro_id, sales_step)
    values (fid, int_, lid, tk, who, day, hrs, bill, coalesce(btrim(x->>'note'), ''), s_at, e_at,
      coalesce(nullif(x->>'source', ''), 'manual'), nullif(x->>'connection_id', '')::uuid, nullif(x->>'booking_id', '')::uuid, ot, dref, dname, iid, step)
    returning id into nid;
    return nid;
  end if;
  update time_entries set family_id = fid, internal = int_, line_id = lid, task_id = tk, worked_on = day, hours = hrs, billable = bill,
    note = coalesce(btrim(x->>'note'), ''), started_at = s_at, ended_at = e_at, overtime = ot,
    deal_ref = dref, deal_name = dname, intro_id = iid, sales_step = step, updated_at = now()
  where id = tid;
  return tid;
end $$;

create or replace function start_timer(x jsonb) returns void language plpgsql security definer set search_path = public as $$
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
  insert into time_timers (user_id, family_id, internal, line_id, task_id, billable, note, deal_ref, deal_name, intro_id, sales_step)
  values (auth.uid(), fid, case when fid is null then int_ end, nullif(x->>'line_id', '')::uuid, tk,
    fid is not null and coalesce((x->>'billable')::boolean, true), coalesce(btrim(x->>'note'), ''),
    case when fid is null and int_ = 'sales' then nullif(btrim(x->>'deal_ref'), '') end,
    case when fid is null and int_ = 'sales' and nullif(btrim(x->>'deal_ref'), '') is not null then nullif(btrim(x->>'deal_name'), '') end,
    case when fid is null and int_ = 'sales' then nullif(x->>'intro_id', '')::uuid end,
    case when fid is null and int_ = 'sales' then nullif(x->>'sales_step', '') end);
end $$;

create or replace function stop_timer(note_ text default null) returns numeric language plpgsql security definer set search_path = public as $$
declare t time_timers; e timestamptz := now(); hrs numeric;
begin
  select * into t from time_timers where user_id = auth.uid();
  if t.user_id is null then raise exception 'No timer is running.'; end if;
  if e - t.started_at > interval '12 hours' then e := t.started_at + interval '12 hours'; end if;
  if e - t.started_at < interval '1 minute' then e := t.started_at + interval '1 minute'; end if;
  delete from time_timers where user_id = auth.uid();
  perform save_time(null, jsonb_build_object('family_id', t.family_id, 'internal', t.internal, 'line_id', t.line_id, 'task_id', t.task_id,
    'billable', t.billable, 'deal_ref', t.deal_ref, 'deal_name', t.deal_name, 'intro_id', t.intro_id, 'sales_step', t.sales_step, 'note', coalesce(nullif(btrim(note_), ''), t.note), 'started_at', t.started_at, 'ended_at', e, 'source', 'timer'));
  hrs := round(extract(epoch from (e - t.started_at)) / 3600.0, 2);
  return hrs;
end $$;

create or replace function my_timer() returns jsonb language sql stable security definer set search_path = public as $$
  select case when is_staff() then (
    select jsonb_build_object('familyId', t.family_id, 'familyName', f.name, 'internal', t.internal, 'lineId', t.line_id, 'item', l.item,
      'taskId', t.task_id, 'taskTitle', k.title, 'billable', t.billable, 'note', t.note, 'startedAt', t.started_at,
      'dealRef', t.deal_ref, 'dealName', t.deal_name, 'introId', t.intro_id, 'introName', i.family_name, 'salesStep', t.sales_step)
    from time_timers t left join families f on f.id = t.family_id left join hour_lines l on l.id = t.line_id left join tasks k on k.id = t.task_id
      left join introductions i on i.id = t.intro_id
    where t.user_id = auth.uid()) end
$$;

drop function my_time(date, date, uuid);
create function my_time(from_ date, to_ date, who uuid default null) returns table (
  id uuid, family_id uuid, family_name text, internal text, line_id uuid, item text, task_id uuid, task_title text, worked_on date, hours numeric,
  billable boolean, note text, started_at timestamptz, ended_at timestamptz, source text, invoiced boolean, editable boolean, overtime boolean,
  deal_ref text, deal_name text, intro_id uuid, intro_name text, sales_step text)
language sql stable security definer set search_path = public as $$
  select t.id, t.family_id, f.name, t.internal, t.line_id, l.item, t.task_id, k.title, t.worked_on, t.hours, t.billable, t.note, t.started_at, t.ended_at, t.source,
    t.invoiced_at is not null or t.invoice_id is not null, time_editable(t), t.overtime,
    t.deal_ref, t.deal_name, t.intro_id, i.family_name, t.sales_step
  from time_entries t left join families f on f.id = t.family_id left join hour_lines l on l.id = t.line_id left join tasks k on k.id = t.task_id
    left join introductions i on i.id = t.intro_id
  where is_staff() and t.user_id = coalesce(case when is_ops() then who end, auth.uid())
    and t.worked_on between from_ and least(to_, from_ + 92)
  order by t.worked_on, t.started_at nulls last, t.created_at
$$;

revoke execute on function my_time(date, date, uuid) from public, anon;
grant execute on function my_time(date, date, uuid) to authenticated;


-- Sales time per prospect: total hours, hours per step, people, first and last day worked.
-- Your own time; the Ops lead sees everyone's. One row per prospect (a deal, an introduction, or neither: "general").
create function sales_time(from_ date, to_ date) returns table (
  deal_ref text, deal_name text, intro_id uuid, intro_name text, intro_status text, hours numeric, steps jsonb, people text[],
  first_day date, last_day date, entries int)
language sql stable security definer set search_path = public as $$
  with t as (
    select t.*, p.name as who from time_entries t join profiles p on p.id = t.user_id
    where is_staff() and t.internal = 'sales' and (t.user_id = auth.uid() or is_ops())
      and t.worked_on between from_ and least(to_, from_ + 1100)
  ), s as (
    select t.deal_ref, t.intro_id, coalesce(t.sales_step, 'other') as step, sum(t.hours) as h from t group by 1, 2, 3
  )
  select t.deal_ref, max(t.deal_name), t.intro_id, max(i.family_name), max(i.status::text), sum(t.hours),
    (select jsonb_object_agg(s.step, s.h) from s where s.deal_ref is not distinct from t.deal_ref and s.intro_id is not distinct from t.intro_id),
    array_agg(distinct t.who), min(t.worked_on), max(t.worked_on), count(*)::int
  from t left join introductions i on i.id = t.intro_id
  group by t.deal_ref, t.intro_id
  order by max(t.worked_on) desc
$$;

revoke execute on function sales_time(date, date) from public, anon;
grant execute on function sales_time(date, date) to authenticated;

-- Your export carries the prospect and step too.
create or replace function export_my_time() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'entries', coalesce((select jsonb_agg(jsonb_build_object('day', worked_on, 'hours', hours, 'family', family_id, 'internal', internal, 'note', note,
        'deal', deal_name, 'introduction', intro_id, 'step', sales_step) order by worked_on)
      from time_entries where user_id = auth.uid()), '[]'::jsonb),
    'time_off', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'starts', starts, 'ends', ends, 'days', days, 'status', status) order by starts)
      from time_off where user_id = auth.uid()), '[]'::jsonb))
$$;
