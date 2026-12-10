-- B8, second part. For the Ops lead, from the admin console:
--   * team roles: set each team member's role (it chooses their desk). Nobody takes away their own Ops role,
--     and there is always at least one active Ops lead.
--   * an expenses deputy: a named team member who reviews and pays the Ops lead's own claims, and nothing else.
--     Nobody decides their own claim (0056), so without a deputy the Ops lead's claims could never be approved.
--     The deputy sees only Ops leads' submitted claims: not the rest of the team's, and no other amounts.
--   * who has two-step, and when each account was last invited.
--   * a "needs attention" overview: invitations not taken up, staff without two-step, open deletion requests,
--     expenses and feedback waiting, families with nobody signed in.
--   * the access log between two dates, for searching and downloading.
-- Every change is written to admin_log, as before.

alter table profiles add column if not exists expenses_deputy boolean not null default false;
alter table profiles add constraint expenses_deputy_staff_only check (not expenses_deputy or role = 'advisor');

create function is_expenses_deputy() returns boolean language sql stable security definer set search_path = public as
$$ select is_staff() and exists (select 1 from profiles where id = auth.uid() and expenses_deputy and status = 'active') $$;

-- May the caller approve, send back or pay this claim? Never their own. Ops: anyone else's.
-- The deputy: an Ops lead's only.
create function can_decide_expense(e expenses) returns boolean language sql stable security definer set search_path = public as $$
  select e.user_id is distinct from auth.uid() and (is_ops()
    or (is_expenses_deputy() and exists (select 1 from profiles p where p.id = e.user_id and p.team_role = 'ops')))
$$;
revoke execute on function is_expenses_deputy(), can_decide_expense(expenses) from public, anon, authenticated;

-- Submitted claims the caller may see: Ops sees all; the deputy sees Ops leads' claims only.
create or replace function team_expenses() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(expense_json(e) || jsonb_build_object('mine', e.user_id = auth.uid(), 'can_decide', can_decide_expense(e))
    order by e.submitted_at desc nulls last), '[]')
  from expenses e where e.status <> 'draft' and (is_ops() or can_decide_expense(e))
$$;

create or replace function review_expense(eid uuid, decision text, note_ text) returns void
language plpgsql security definer set search_path = public as $$
declare e expenses;
begin
  select * into e from expenses where id = eid;
  if e.id is null or not (is_ops() or can_decide_expense(e)) then raise exception 'Only Operations reviews expenses.'; end if;
  if e.status <> 'submitted' then raise exception 'This claim is not waiting for review.'; end if;
  if e.user_id = auth.uid() then raise exception 'Someone else has to review your own claims.'; end if;
  if not can_decide_expense(e) then raise exception 'Not allowed'; end if;
  if decision not in ('approve', 'return') then raise exception 'Approve or send back.'; end if;
  if decision = 'return' and trim(coalesce(note_, '')) = '' then raise exception 'Say why it is being sent back.'; end if;
  update expenses set status = case when decision = 'approve' then 'approved' else 'returned' end,
    reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(trim(coalesce(note_, '')), 1000), updated_at = now()
  where id = eid;
  perform notify(e.user_id, auth.uid(), 'expense',
    case when decision = 'approve' then 'An expense claim of yours was approved' else 'An expense claim of yours was sent back' end,
    null, '/family', '/advisor/expenses');
end $$;

create or replace function pay_expenses(ids uuid[], ref text) returns int
language plpgsql security definer set search_path = public as $$
declare n int; u record;
begin
  if not (is_ops() or is_expenses_deputy()) then raise exception 'Only Operations marks expenses paid.'; end if;
  if exists (select 1 from expenses e where e.id = any(ids) and (e.status <> 'approved' or not can_decide_expense(e))) then
    raise exception 'Only approved claims made by someone else can be marked paid.';
  end if;
  update expenses set status = 'paid', paid_by = auth.uid(), paid_at = now(), paid_ref = left(trim(coalesce(ref, '')), 80), updated_at = now()
  where id = any(ids);
  get diagnostics n = row_count;
  for u in select distinct user_id from expenses where id = any(ids) and user_id is not null loop
    perform notify(u.user_id, auth.uid(), 'expense', 'Expenses of yours have been paid', null, '/family', '/advisor/expenses');
  end loop;
  return n;
end $$;

-- When an Ops lead submits, the deputy is told too (never how much).
create or replace function submit_expenses(ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int; o record; i_am_ops boolean := is_ops();
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  if exists (select 1 from expenses where id = any(ids) and (user_id is distinct from auth.uid() or status not in ('draft', 'returned'))) then
    raise exception 'Only your own claims that are not yet submitted can be submitted.';
  end if;
  if exists (select 1 from expenses where id = any(ids) and receipt_path is null and no_receipt_reason = '') then
    raise exception 'Attach a receipt to each claim, or say why there is none.';
  end if;
  update expenses set status = 'submitted', submitted_at = now(), review_note = '', reviewed_by = null, reviewed_at = null, updated_at = now()
  where id = any(ids);
  get diagnostics n = row_count;
  if n > 0 then
    for o in select id from profiles where role = 'advisor' and status = 'active' and id <> auth.uid()
               and (team_role = 'ops' or (i_am_ops and expenses_deputy)) loop
      perform notify(o.id, auth.uid(), 'expense', 'Expenses to review', null, '/family', '/advisor/expenses?tab=review');
    end loop;
  end if;
  return n;
end $$;

create or replace function can_read_receipt(object_name text) returns boolean language sql stable security definer set search_path = public as $$
  select is_staff() and (public.storage_family(object_name) = auth.uid()
    or exists (select 1 from expenses e where e.receipt_path = object_name and e.status <> 'draft' and (is_ops() or can_decide_expense(e))))
$$;

-- ---------------------------------------------------------------- team roles and the deputy

create function admin_set_team_role(uid uuid, r team_role) returns void language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  perform admin_check();
  select * into p from profiles where id = uid;
  if p.id is null or p.role <> 'advisor' then raise exception 'Choose a member of the team.'; end if;
  if p.status = 'disabled' then raise exception 'Switch the account back on first.'; end if;
  if p.team_role is not distinct from r then return; end if;
  if uid = auth.uid() and p.team_role = 'ops' and r is distinct from 'ops' then
    raise exception 'You cannot take away your own Ops role. Another Ops lead can.';
  end if;
  if p.team_role = 'ops' and r is distinct from 'ops'
     and not exists (select 1 from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' and id <> uid) then
    raise exception 'There must always be one active Ops lead.';
  end if;
  update profiles set team_role = r where id = uid;
  -- An Ops lead's claims are decided by Ops anyway; the deputy flag only matters for others.
  perform admin_note('changed team role', p.name, coalesce(r::text, 'none'));
end $$;

create function admin_set_expenses_deputy(uid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  perform admin_check();
  select * into p from profiles where id = uid;
  if p.id is null or p.role <> 'advisor' then raise exception 'Choose a member of the team.'; end if;
  if on_ and p.status <> 'active' then raise exception 'Choose someone whose account is active.'; end if;
  if on_ and uid = auth.uid() then raise exception 'Your deputy has to be someone else: nobody decides their own claims.'; end if;
  if p.expenses_deputy = on_ then return; end if;
  update profiles set expenses_deputy = on_ where id = uid;
  perform admin_note(case when on_ then 'named expenses deputy' else 'removed expenses deputy' end, p.name, null);
end $$;

-- ---------------------------------------------------------------- reading

drop function admin_people();
create function admin_people() returns table (
  id uuid, name text, email text, role user_role, status text, team_role team_role, relation text,
  family_id uuid, family_name text, partner_id uuid, partner_name text, charity_id uuid, charity_name text, last_sign_in timestamptz,
  two_step boolean, expenses_deputy boolean, invited_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_check();
  return query
    select p.id, p.name, p.email, p.role, p.status, p.team_role, p.relation, p.family_id, f.name, p.partner_id, pt.name, p.charity_id, c.name,
      (select max(e.at) from audit_events e where e.actor_id = p.id and e.action = 'signed_in'),
      exists (select 1 from auth.mfa_factors m where m.user_id = p.id and m.status = 'verified'),
      p.expenses_deputy,
      (select max(i.created_at) from invitations i where i.user_id = p.id)
    from profiles p left join families f on f.id = p.family_id left join partners pt on pt.id = p.partner_id left join charities c on c.id = p.charity_id
    order by p.role, p.name;
end $$;

-- What needs the Ops lead's attention. Names and counts only: never what anyone wrote, never amounts.
create function admin_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare out jsonb;
begin
  perform admin_check();
  select jsonb_build_object(
    'invited', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role, 'family_name', f.name,
        'invited_at', (select max(i.created_at) from invitations i where i.user_id = p.id)) order by p.name)
      from profiles p left join families f on f.id = p.family_id where p.status = 'invited'), '[]'),
    'staff_without_two_step', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name)
      from profiles p where p.role = 'advisor' and p.status = 'active'
        and not exists (select 1 from auth.mfa_factors m where m.user_id = p.id and m.status = 'verified')), '[]'),
    'deletion_requests', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'requester_name', d.requester_name, 'family_id', d.family_id,
        'family_name', f.name, 'scope', d.scope, 'created_at', d.created_at) order by d.created_at)
      from deletion_requests d left join families f on f.id = d.family_id where d.status = 'open'), '[]'),
    'families_nobody_in', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name) order by f.name)
      from families f where f.name !~* '^test\M'
        and not exists (select 1 from profiles p where p.family_id = f.id and p.status = 'active')), '[]'),
    'expenses_waiting', (select count(*) from expenses where status = 'submitted'),
    'expenses_to_pay', (select count(*) from expenses where status = 'approved'),
    'ops_claims_waiting', (select count(*) from expenses e join profiles p on p.id = e.user_id where e.status in ('submitted', 'approved') and p.team_role = 'ops'),
    'deputy', (select name from profiles where expenses_deputy and status = 'active' order by name limit 1),
    'ops_leads', (select count(*) from profiles where role = 'advisor' and team_role = 'ops' and status = 'active'),
    'feedback_new', (select count(*) from feedback where status = 'new'),
    'switched_off', (select count(*) from profiles where status = 'disabled'),
    'quiet_family_members', (select count(*) from profiles p where p.role = 'family' and p.status = 'active'
        and coalesce((select max(e.at) from audit_events e where e.actor_id = p.id and e.action = 'signed_in'), '-infinity') < now() - interval '90 days')
  ) into out;
  return out;
end $$;

-- The access log between two dates (at most 5,000 rows), for searching and downloading.
create function admin_audit_between(from_ date, to_ date) returns table (at timestamptz, source text, actor_name text, action text, family_name text, target text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_check();
  if from_ is null or to_ is null or to_ < from_ then raise exception 'Choose a start and an end date.'; end if;
  if to_ - from_ > 400 then raise exception 'Choose at most about a year at a time.'; end if;
  return query
    select * from (
      select e.at, 'access'::text, a.name, e.action::text, f.name, e.target
      from audit_events e left join profiles a on a.id = e.actor_id left join families f on f.id = e.family_id
      where e.at >= from_ and e.at < to_ + 1
      union all
      select l.at, 'admin'::text, a.name, l.action, null::text, l.target || coalesce(': ' || l.detail, '')
      from admin_log l left join profiles a on a.id = l.actor_id
      where l.at >= from_ and l.at < to_ + 1
    ) x order by 1 desc limit 5000;
end $$;

revoke execute on function admin_set_team_role(uuid, team_role), admin_set_expenses_deputy(uuid, boolean), admin_people(), admin_overview(),
  admin_audit_between(date, date) from public, anon;
grant execute on function admin_set_team_role(uuid, team_role), admin_set_expenses_deputy(uuid, boolean), admin_people(), admin_overview(),
  admin_audit_between(date, date) to authenticated;
