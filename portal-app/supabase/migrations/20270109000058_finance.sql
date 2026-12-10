-- Finance (roadmap G1–G4, G6–G8): rate card, quotes and proposals, family budgets, cost rates and overheads,
-- invoice amounts, and the policies that decide what reaches budgets and invoices.
--
-- Who sees money:
--   Operations: everything here.
--   Sales: the rate card, and quotes (which they build). Never cost rates, budgets, overheads, profit or invoices.
--   A family member: only a proposal sent to them by name, with its prices. Nothing else, ever.
--   Everyone else (other staff, partners, charities): nothing. Giving amounts are not part of this, and never are.
-- Tables are closed; everything goes through the functions below. Revenue, profit and forecast are worked out in the
-- app from finance_data(), which only Operations can call.

-- ------------------------------------------------------------------ helpers

create function is_sales() returns boolean language sql stable security definer set search_path = public as
$$ select is_staff() and exists (select 1 from profiles where id = auth.uid() and team_role = 'sales' and status = 'active') $$;
create function can_quote() returns boolean language sql stable security definer set search_path = public as
$$ select is_ops() or is_sales() $$;

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('task', 'message', 'comment', 'document', 'community', 'due', 'request', 'academy', 'form', 'feedback', 'expense', 'finance'));

-- ------------------------------------------------------------------ settings and policies (G8)

create table finance_settings (
  id int primary key default 1 check (id = 1),
  currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  default_rate numeric(10, 2) not null default 0 check (default_rate >= 0),            -- an hour of billable time with no rate of its own
  overhead_month numeric(12, 2) not null default 0 check (overhead_month >= 0),       -- the firm's running costs a month, unless a month says otherwise
  vat_rate numeric(5, 2) not null default 20 check (vat_rate between 0 and 50),
  payment_days int not null default 30 check (payment_days between 0 and 120),
  discount_needs_ops_over numeric(5, 2) not null default 10 check (discount_needs_ops_over between 0 and 100),
  invoice_approved_time_only boolean not null default false,                         -- only time in approved timesheet weeks reaches an invoice
  expense_receipt_over numeric(12, 2) check (expense_receipt_over is null or expense_receipt_over >= 0), -- above this a receipt is required, a reason is not enough
  expense_note_over numeric(12, 2) check (expense_note_over is null or expense_note_over >= 0),          -- approving above this needs a note
  budget_warn_pct int not null default 80 check (budget_warn_pct between 10 and 100),
  updated_at timestamptz not null default now()
);
insert into finance_settings (id) values (1);
alter table finance_settings enable row level security;
revoke all on finance_settings from anon, authenticated;

-- ------------------------------------------------------------------ rate card (G2)

create table rate_card (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 120),
  stage text check (stage is null or stage in ('snapshot', 'discovery', 'cornerstone', 'blueprint', 'academy', 'mantle', 'cadence')),
  unit text not null check (unit in ('hour', 'fixed', 'month')),
  role text check (role is null or role in ('ops', 'giving', 'sales', 'delivery')),   -- an hourly rate for a role, used for placeholders
  hours numeric(6, 1) check (hours is null or hours between 0 and 2000),             -- the usual hours, for a fixed fee
  price numeric(12, 2) not null check (price >= 0 and price <= 10000000),
  note text not null default '' check (length(note) <= 300),
  active boolean not null default true,
  position int not null default 0,
  updated_at timestamptz not null default now()
);
alter table rate_card enable row level security;
revoke all on rate_card from anon, authenticated;

-- ------------------------------------------------------------------ quotes and proposals (G1)

create table quotes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references families on delete cascade,
  prospect text not null default '' check (length(prospect) <= 120),               -- before the family has a portal account
  deal_ref text check (deal_ref is null or length(deal_ref) <= 40),
  title text not null check (length(btrim(title)) between 2 and 160),
  intro text not null default '' check (length(intro) <= 4000),
  terms text not null default '' check (length(terms) <= 4000),
  currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  discount_pct numeric(5, 2) not null default 0 check (discount_pct between 0 and 100),
  valid_until date,
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined', 'withdrawn')),
  parent_id uuid references quotes on delete set null,
  version int not null default 1,
  to_users uuid[] not null default '{}',
  discount_ok_by uuid references profiles on delete set null,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_by uuid references profiles on delete set null,
  sent_at timestamptz,
  decided_by uuid references profiles on delete set null,
  decided_name text,
  decided_at timestamptz,
  decline_reason text not null default '' check (length(decline_reason) <= 1000),
  check (family_id is not null or length(btrim(prospect)) > 0)
);
create index on quotes (family_id, status);
alter table quotes enable row level security;
revoke all on quotes from anon, authenticated;

create table quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references quotes on delete cascade,
  position int not null default 0,
  stage text not null check (stage in ('snapshot', 'discovery', 'cornerstone', 'blueprint', 'academy', 'mantle', 'cadence')),
  item text not null check (length(btrim(item)) between 2 and 120),
  billing text not null default 'fixed' check (billing in ('fixed', 'tm', 'nonbillable')),
  role text check (role is null or role in ('ops', 'giving', 'sales', 'delivery')),
  hours numeric(6, 1) not null default 0 check (hours between 0 and 2000),
  rate numeric(10, 2) not null default 0 check (rate >= 0),
  fixed_amount numeric(12, 2) not null default 0 check (fixed_amount >= 0),
  discount_pct numeric(5, 2) not null default 0 check (discount_pct between 0 and 100),
  per_year boolean not null default false,
  note text not null default '' check (length(note) <= 300)
);
create index on quote_lines (quote_id, position);
alter table quote_lines enable row level security;
revoke all on quote_lines from anon, authenticated;

-- A line's price before the quote's own discount.
create function quote_line_total(l quote_lines) returns numeric language sql immutable as $$
  select round(case l.billing when 'fixed' then l.fixed_amount when 'tm' then l.hours * l.rate else 0 end * (1 - l.discount_pct / 100), 2)
$$;
create function quote_total(qid uuid) returns numeric language sql stable security definer set search_path = public as $$
  select round(coalesce(sum(quote_line_total(l)), 0) * (1 - (select discount_pct from quotes where id = qid) / 100), 2) from quote_lines l where l.quote_id = qid
$$;
-- The largest discount on the quote, overall or on a line, for the approval policy.
create function quote_discount(qid uuid) returns numeric language sql stable security definer set search_path = public as $$
  select greatest((select discount_pct from quotes where id = qid), coalesce((select max(discount_pct) from quote_lines where quote_id = qid), 0))
$$;

create function quote_json(q quotes, staff boolean) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', q.id, 'family_id', q.family_id, 'family_name', (select name from families where id = q.family_id), 'prospect', q.prospect,
    'title', q.title, 'intro', q.intro, 'terms', q.terms, 'currency', q.currency, 'discount_pct', q.discount_pct,
    'valid_until', q.valid_until, 'status', q.status, 'version', q.version, 'total', quote_total(q.id),
    'sent_at', q.sent_at, 'sent_by_name', case when q.sent_by is null then null else name_of(q.sent_by) end,
    'decided_name', q.decided_name, 'decided_at', q.decided_at, 'decline_reason', q.decline_reason,
    'lines', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'position', l.position, 'stage', l.stage, 'item', l.item, 'billing', l.billing,
        'role', l.role, 'hours', l.hours, 'rate', l.rate, 'fixed_amount', l.fixed_amount, 'discount_pct', l.discount_pct, 'per_year', l.per_year,
        'note', l.note, 'total', quote_line_total(l)) order by l.position, l.id) from quote_lines l where l.quote_id = q.id), '[]'::jsonb))
  || case when staff then jsonb_build_object('deal_ref', q.deal_ref, 'parent_id', q.parent_id, 'to_users', to_jsonb(q.to_users),
       'to_names', coalesce((select jsonb_agg(p.name order by p.name) from profiles p where p.id = any(q.to_users)), '[]'::jsonb),
       'discount_ok_by_name', case when q.discount_ok_by is null then null else name_of(q.discount_ok_by) end,
       'created_by_name', case when q.created_by is null then null else name_of(q.created_by) end,
       'created_at', q.created_at, 'updated_at', q.updated_at, 'max_discount', quote_discount(q.id)) else '{}'::jsonb end
$$;

-- Sales and Operations: every quote. Families never reach this.
create function quotes_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(quote_json(q, true) order by q.updated_at desc), '[]') from quotes q where can_quote()
$$;

-- Save a draft: x = {family_id, prospect, deal_ref, title, intro, terms, currency, discount_pct, valid_until, lines: [...]}. Lines are replaced.
create function save_quote(qid uuid, x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare q quotes; nid uuid; l jsonb; i int := 0;
begin
  if not can_quote() then raise exception 'Quotes are made by Sales and Operations.'; end if;
  if qid is not null then
    select * into q from quotes where id = qid;
    if q.id is null then raise exception 'No such quote.'; end if;
    if q.status <> 'draft' then raise exception 'Only a draft can be changed. Duplicate it to make a new version.'; end if;
  end if;
  if nullif(x->>'family_id', '') is not null and not exists (select 1 from families where id = (x->>'family_id')::uuid) then raise exception 'No such family.'; end if;
  if qid is null then
    insert into quotes (family_id, prospect, deal_ref, title, intro, terms, currency, discount_pct, valid_until, created_by)
    values (nullif(x->>'family_id', '')::uuid, btrim(coalesce(x->>'prospect', '')), nullif(btrim(coalesce(x->>'deal_ref', '')), ''), btrim(coalesce(x->>'title', '')),
      coalesce(x->>'intro', ''), coalesce(x->>'terms', ''), upper(coalesce(nullif(x->>'currency', ''), (select currency from finance_settings where id = 1))),
      coalesce(nullif(x->>'discount_pct', '')::numeric, 0), nullif(x->>'valid_until', '')::date, auth.uid()) returning id into nid;
  else
    update quotes set family_id = nullif(x->>'family_id', '')::uuid, prospect = btrim(coalesce(x->>'prospect', '')),
      deal_ref = nullif(btrim(coalesce(x->>'deal_ref', '')), ''), title = btrim(coalesce(x->>'title', '')), intro = coalesce(x->>'intro', ''),
      terms = coalesce(x->>'terms', ''), currency = upper(coalesce(nullif(x->>'currency', ''), currency)),
      discount_pct = coalesce(nullif(x->>'discount_pct', '')::numeric, 0), valid_until = nullif(x->>'valid_until', '')::date,
      discount_ok_by = null, updated_at = now()
    where id = qid;
    nid := qid;
    delete from quote_lines where quote_id = qid;
  end if;
  for l in select * from jsonb_array_elements(coalesce(x->'lines', '[]'::jsonb)) loop
    insert into quote_lines (quote_id, position, stage, item, billing, role, hours, rate, fixed_amount, discount_pct, per_year, note)
    values (nid, i, l->>'stage', btrim(coalesce(l->>'item', '')), coalesce(nullif(l->>'billing', ''), 'fixed'), nullif(l->>'role', ''),
      coalesce(nullif(l->>'hours', '')::numeric, 0), coalesce(nullif(l->>'rate', '')::numeric, 0), coalesce(nullif(l->>'fixed_amount', '')::numeric, 0),
      coalesce(nullif(l->>'discount_pct', '')::numeric, 0), coalesce((l->>'per_year')::boolean, false), coalesce(l->>'note', ''));
    i := i + 1;
  end loop;
  return nid;
end $$;

-- Copy a quote into a new draft, to change it or to compare two scenarios.
create function duplicate_quote(qid uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare q quotes; nid uuid;
begin
  if not can_quote() then raise exception 'Quotes are made by Sales and Operations.'; end if;
  select * into q from quotes where id = qid;
  if q.id is null then raise exception 'No such quote.'; end if;
  insert into quotes (family_id, prospect, deal_ref, title, intro, terms, currency, discount_pct, valid_until, parent_id, version, created_by)
  values (q.family_id, q.prospect, q.deal_ref, q.title, q.intro, q.terms, q.currency, q.discount_pct, q.valid_until, q.id,
    (select coalesce(max(version), 0) + 1 from quotes where id = q.id or parent_id = coalesce(q.parent_id, q.id) or id = coalesce(q.parent_id, q.id)), auth.uid())
  returning id into nid;
  insert into quote_lines (quote_id, position, stage, item, billing, role, hours, rate, fixed_amount, discount_pct, per_year, note)
  select nid, position, stage, item, billing, role, hours, rate, fixed_amount, discount_pct, per_year, note from quote_lines where quote_id = qid;
  return nid;
end $$;

create function delete_quote(qid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not can_quote() then raise exception 'Quotes are made by Sales and Operations.'; end if;
  delete from quotes where id = qid and status = 'draft';
  if not found then raise exception 'Only a draft can be deleted. Withdraw a sent proposal instead.'; end if;
end $$;

-- Operations agrees a discount above the policy, so Sales can send it.
create function approve_quote_discount(qid uuid) returns void language plpgsql security definer set search_path = public as $$
declare q quotes;
begin
  if not is_ops() then raise exception 'Only Operations agrees a discount above the policy.'; end if;
  select * into q from quotes where id = qid and status = 'draft';
  if q.id is null then raise exception 'Only a draft can be agreed.'; end if;
  update quotes set discount_ok_by = auth.uid(), updated_at = now() where id = qid;
  if q.created_by is not null and q.created_by <> auth.uid() then
    perform notify(q.created_by, auth.uid(), 'finance', 'A discount on a quote was agreed', null, '/family', '/advisor/quotes');
  end if;
end $$;

-- Send a draft to chosen members of its family. They are told there is a proposal to read; never the price.
create function send_quote(qid uuid, members uuid[]) returns void language plpgsql security definer set search_path = public as $$
declare q quotes; s finance_settings; m uuid;
begin
  if not can_quote() then raise exception 'Quotes are made by Sales and Operations.'; end if;
  select * into q from quotes where id = qid;
  select * into s from finance_settings where id = 1;
  if q.id is null or q.status <> 'draft' then raise exception 'Only a draft can be sent.'; end if;
  if q.family_id is null then raise exception 'Choose the family first. A prospect needs a portal account before a proposal can be sent.'; end if;
  if not exists (select 1 from quote_lines where quote_id = qid) then raise exception 'Add at least one line.'; end if;
  if coalesce(array_length(members, 1), 0) = 0 then raise exception 'Choose who in the family receives it.'; end if;
  if exists (select 1 from unnest(members) u where not exists (select 1 from profiles p where p.id = u and p.family_id = q.family_id and p.role = 'family' and p.status = 'active')) then
    raise exception 'Send only to members of this family who have signed in.'; end if;
  if quote_discount(qid) > s.discount_needs_ops_over and not is_ops() and q.discount_ok_by is null then
    raise exception 'A discount above % per cent needs Operations to agree it first.', trim(to_char(s.discount_needs_ops_over, 'FM990.##')); end if;
  -- One live proposal per family: an earlier one still waiting is withdrawn.
  update quotes set status = 'withdrawn', updated_at = now() where family_id = q.family_id and status = 'sent' and id <> qid;
  update quotes set status = 'sent', to_users = members, sent_by = auth.uid(), sent_at = now(), updated_at = now() where id = qid;
  foreach m in array members loop
    perform notify(m, auth.uid(), 'finance', 'Your advisor shared a proposal with you', q.family_id, '/family/proposal', null);
  end loop;
end $$;

create function withdraw_quote(qid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not can_quote() then raise exception 'Quotes are made by Sales and Operations.'; end if;
  update quotes set status = 'withdrawn', updated_at = now() where id = qid and status = 'sent';
  if not found then raise exception 'Only a proposal waiting for an answer can be withdrawn.'; end if;
end $$;

-- A family member: the proposals sent to them by name. Never drafts, never anyone else's.
create function my_proposals() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(quote_json(q, false) order by q.sent_at desc), '[]')
  from quotes q join profiles p on p.id = auth.uid()
  where p.role = 'family' and p.status = 'active' and q.family_id = p.family_id and auth.uid() = any(q.to_users)
    and q.status in ('sent', 'accepted', 'declined')
$$;

-- Accept or decline a proposal sent to you. Accepting sets up the family's plan and budgets.
create function decide_proposal(qid uuid, accept boolean, reason text default '') returns void language plpgsql security definer set search_path = public as $$
declare q quotes; me profiles; l record; s finance_settings; staff record; nid uuid;
begin
  select * into me from profiles where id = auth.uid();
  select * into q from quotes where id = qid;
  select * into s from finance_settings where id = 1;
  if q.id is null or me.role <> 'family' or me.family_id is distinct from q.family_id or not (me.id = any(q.to_users)) then raise exception 'Not allowed'; end if;
  if q.status <> 'sent' then raise exception 'This proposal is not waiting for an answer.'; end if;
  if q.valid_until is not null and q.valid_until < current_date then raise exception 'This proposal has expired. Ask your advisor for a new one.'; end if;
  update quotes set status = case when accept then 'accepted' else 'declined' end, decided_by = me.id, decided_name = me.name, decided_at = now(),
    decline_reason = case when accept then '' else left(btrim(coalesce(reason, '')), 1000) end, updated_at = now() where id = qid;
  if accept then
    for l in select * from quote_lines where quote_id = qid order by position loop
      insert into hour_lines (family_id, stage, item, allocated, per_year, note, position)
      values (q.family_id, l.stage, l.item, l.hours, l.per_year, l.note, 100 + l.position) returning id into nid;
      insert into line_rates (line_id, quote_line_id, billing, rate, fixed_amount, currency)
      values (nid, l.id, l.billing, l.rate * (1 - l.discount_pct / 100) * (1 - q.discount_pct / 100),
        round(l.fixed_amount * (1 - l.discount_pct / 100) * (1 - q.discount_pct / 100), 2), q.currency);
    end loop;
    insert into family_budgets (family_id, stage, hours, amount, currency, quote_id, warn_pct)
    select q.family_id, ql.stage, sum(ql.hours), round(sum(quote_line_total(ql)) * (1 - q.discount_pct / 100), 2), q.currency, q.id, s.budget_warn_pct
    from quote_lines ql where ql.quote_id = qid and ql.billing <> 'nonbillable' group by ql.stage
    on conflict (family_id, stage) do update set hours = family_budgets.hours + excluded.hours, amount = family_budgets.amount + excluded.amount,
      quote_id = excluded.quote_id, warned_at = null, updated_at = now();
  end if;
  for staff in select id from profiles where role = 'advisor' and status = 'active' and (team_role = 'ops' or id = q.sent_by or id = q.created_by) loop
    perform notify(staff.id, me.id, 'finance', case when accept then 'A proposal was accepted' else 'A proposal was declined' end, null, '/family', '/advisor/quotes');
  end loop;
end $$;

-- ------------------------------------------------------------------ what each plan line is billed at, and budgets (G3)

create table line_rates (
  line_id uuid primary key references hour_lines on delete cascade,
  quote_line_id uuid references quote_lines on delete set null,
  billing text not null default 'tm' check (billing in ('fixed', 'tm', 'nonbillable')),
  rate numeric(10, 2) not null default 0 check (rate >= 0),
  fixed_amount numeric(12, 2) not null default 0 check (fixed_amount >= 0),
  currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$')
);
alter table line_rates enable row level security;
revoke all on line_rates from anon, authenticated;

create table family_budgets (
  family_id uuid not null references families on delete cascade,
  stage text not null check (stage in ('snapshot', 'discovery', 'cornerstone', 'blueprint', 'academy', 'mantle', 'cadence')),
  hours numeric(7, 1) not null default 0 check (hours >= 0),
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  warn_pct int not null default 80 check (warn_pct between 10 and 100),
  cap boolean not null default false,                -- stop more time being logged once the hours are used
  quote_id uuid references quotes on delete set null,
  warned_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (family_id, stage)
);
alter table family_budgets enable row level security;
revoke all on family_budgets from anon, authenticated;

-- Billable hours logged against a family's stage.
create function budget_used(fid uuid, st text) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(t.hours), 0) from time_entries t join hour_lines l on l.id = t.line_id where t.family_id = fid and l.stage = st and t.billable
$$;

-- When time is logged: refuse it past a capped budget (Operations may still log), and tell Operations once a budget passes its warning.
create function time_budget_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare b family_budgets; st text; used numeric; o record;
begin
  if new.family_id is null or new.line_id is null or not new.billable then return new; end if;
  select stage into st from hour_lines where id = new.line_id;
  select * into b from family_budgets where family_id = new.family_id and stage = st;
  if b.family_id is null or b.hours = 0 then return new; end if;
  used := budget_used(new.family_id, st) - case when tg_op = 'UPDATE' and old.billable and old.line_id is not distinct from new.line_id then old.hours else 0 end + new.hours;
  if b.cap and used > b.hours and not is_ops() then
    raise exception 'The budget for this stage is used up. Ask Operations to raise it, or log the time as not billable.';
  end if;
  if b.warned_at is null and used >= b.hours * b.warn_pct / 100 then
    update family_budgets set warned_at = now() where family_id = b.family_id and stage = b.stage;
    for o in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' loop
      perform notify(o.id, null, 'finance', 'A family budget is nearly used', null, '/family', '/advisor/finance?tab=budgets');
    end loop;
  end if;
  return new;
end $$;
create trigger time_budget_guard before insert or update of hours, line_id, billable on time_entries for each row execute function time_budget_guard();

create function budgets_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('family_id', b.family_id, 'family_name', f.name, 'stage', b.stage, 'hours', b.hours, 'amount', b.amount,
    'currency', b.currency, 'warn_pct', b.warn_pct, 'cap', b.cap, 'used', budget_used(b.family_id, b.stage), 'warned_at', b.warned_at,
    'quote_title', (select title from quotes where id = b.quote_id)) order by f.name, b.stage), '[]')
  from family_budgets b join families f on f.id = b.family_id where is_ops()
$$;

create function save_budget(fid uuid, st text, x jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations sets budgets.'; end if;
  insert into family_budgets (family_id, stage, hours, amount, currency, warn_pct, cap)
  values (fid, st, coalesce((x->>'hours')::numeric, 0), coalesce((x->>'amount')::numeric, 0),
    upper(coalesce(nullif(x->>'currency', ''), (select currency from finance_settings where id = 1))),
    coalesce((x->>'warn_pct')::int, (select budget_warn_pct from finance_settings where id = 1)), coalesce((x->>'cap')::boolean, false))
  on conflict (family_id, stage) do update set hours = excluded.hours, amount = excluded.amount, currency = excluded.currency,
    warn_pct = excluded.warn_pct, cap = excluded.cap, warned_at = null, updated_at = now();
end $$;

create function delete_budget(fid uuid, st text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations sets budgets.'; end if;
  delete from family_budgets where family_id = fid and stage = st;
end $$;

-- How a plan line is billed, set by Operations (lines made before quotes have none: they bill at the default rate).
create function save_line_rate(lid uuid, x jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations sets rates.'; end if;
  if not exists (select 1 from hour_lines where id = lid) then raise exception 'No such line.'; end if;
  insert into line_rates (line_id, billing, rate, fixed_amount, currency)
  values (lid, coalesce(nullif(x->>'billing', ''), 'tm'), coalesce((x->>'rate')::numeric, 0), coalesce((x->>'fixed_amount')::numeric, 0),
    upper(coalesce(nullif(x->>'currency', ''), (select currency from finance_settings where id = 1))))
  on conflict (line_id) do update set billing = excluded.billing, rate = excluded.rate, fixed_amount = excluded.fixed_amount, currency = excluded.currency;
end $$;

-- ------------------------------------------------------------------ cost rates and overheads (G4)

create table staff_costs (
  user_id uuid not null references profiles on delete cascade,
  effective_from date not null,
  cost_hour numeric(10, 2) not null check (cost_hour >= 0),
  overtime_hour numeric(10, 2) check (overtime_hour is null or overtime_hour >= 0),
  primary key (user_id, effective_from)
);
alter table staff_costs enable row level security;
revoke all on staff_costs from anon, authenticated;

create table overhead_months (
  month date primary key check (extract(day from month) = 1),
  amount numeric(12, 2) not null check (amount >= 0),
  note text not null default '' check (length(note) <= 300)
);
alter table overhead_months enable row level security;
revoke all on overhead_months from anon, authenticated;

create function save_staff_cost(who uuid, x jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations sets cost rates.'; end if;
  if not exists (select 1 from profiles where id = who and role = 'advisor') then raise exception 'Only for the Entruvant team.'; end if;
  insert into staff_costs (user_id, effective_from, cost_hour, overtime_hour)
  values (who, coalesce(nullif(x->>'effective_from', '')::date, date_trunc('month', current_date)::date), (x->>'cost_hour')::numeric, nullif(x->>'overtime_hour', '')::numeric)
  on conflict (user_id, effective_from) do update set cost_hour = excluded.cost_hour, overtime_hour = excluded.overtime_hour;
end $$;

create function delete_staff_cost(who uuid, from_ date) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations sets cost rates.'; end if;
  delete from staff_costs where user_id = who and effective_from = from_;
end $$;

create function save_overhead_month(m date, amount_ numeric, note_ text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations sets overheads.'; end if;
  if amount_ is null then delete from overhead_months where month = date_trunc('month', m)::date; return; end if;
  insert into overhead_months (month, amount, note) values (date_trunc('month', m)::date, amount_, coalesce(note_, ''))
  on conflict (month) do update set amount = excluded.amount, note = excluded.note;
end $$;

-- ------------------------------------------------------------------ rate card functions

create function rate_card_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(r) order by r.position, r.name), '[]') from rate_card r where can_quote()
$$;

create function save_rate(rid uuid, x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  if not is_ops() then raise exception 'Only Operations keeps the rate card.'; end if;
  if rid is null then
    insert into rate_card (name, stage, unit, role, hours, price, note, active, position)
    values (btrim(x->>'name'), nullif(x->>'stage', ''), x->>'unit', nullif(x->>'role', ''), nullif(x->>'hours', '')::numeric, (x->>'price')::numeric,
      coalesce(x->>'note', ''), coalesce((x->>'active')::boolean, true), coalesce((x->>'position')::int, 0)) returning id into nid;
    return nid;
  end if;
  update rate_card set name = btrim(x->>'name'), stage = nullif(x->>'stage', ''), unit = x->>'unit', role = nullif(x->>'role', ''),
    hours = nullif(x->>'hours', '')::numeric, price = (x->>'price')::numeric, note = coalesce(x->>'note', ''),
    active = coalesce((x->>'active')::boolean, true), position = coalesce((x->>'position')::int, position), updated_at = now()
  where id = rid;
  if not found then raise exception 'No such rate.'; end if;
  return rid;
end $$;

create function delete_rate(rid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations keeps the rate card.'; end if;
  delete from rate_card where id = rid;
end $$;

-- ------------------------------------------------------------------ settings functions

create function finance_settings_get() returns jsonb language sql stable security definer set search_path = public as $$
  select case when is_ops() then to_jsonb(s) - 'id' when is_sales() then jsonb_build_object('currency', s.currency, 'discount_needs_ops_over', s.discount_needs_ops_over) end
  from finance_settings s where s.id = 1
$$;

create function save_finance_settings(x jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations sets finance policies.'; end if;
  update finance_settings set
    currency = upper(coalesce(nullif(x->>'currency', ''), currency)),
    default_rate = coalesce((x->>'default_rate')::numeric, default_rate),
    overhead_month = coalesce((x->>'overhead_month')::numeric, overhead_month),
    vat_rate = coalesce((x->>'vat_rate')::numeric, vat_rate),
    payment_days = coalesce((x->>'payment_days')::int, payment_days),
    discount_needs_ops_over = coalesce((x->>'discount_needs_ops_over')::numeric, discount_needs_ops_over),
    invoice_approved_time_only = coalesce((x->>'invoice_approved_time_only')::boolean, invoice_approved_time_only),
    expense_receipt_over = case when x ? 'expense_receipt_over' then nullif(x->>'expense_receipt_over', '')::numeric else expense_receipt_over end,
    expense_note_over = case when x ? 'expense_note_over' then nullif(x->>'expense_note_over', '')::numeric else expense_note_over end,
    budget_warn_pct = coalesce((x->>'budget_warn_pct')::int, budget_warn_pct),
    updated_at = now()
  where id = 1;
end $$;

-- ------------------------------------------------------------------ approval policies (G8) on time and expenses

-- Is this time in a week whose timesheet is approved?
create function time_approved(who uuid, day date) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from timesheet_weeks w where w.user_id = who and w.week_start = week_of(day) and w.status = 'approved')
$$;

create or replace function create_invoice_draft(fid uuid, from_ date, to_ date) returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid; only_ok boolean := (select invoice_approved_time_only from finance_settings where id = 1);
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  if to_ < from_ then raise exception 'The end is before the start.'; end if;
  if not exists (select 1 from time_entries where family_id = fid and billable and invoiced_at is null and invoice_id is null and worked_on between from_ and to_
      and (not only_ok or time_approved(user_id, worked_on))) then
    raise exception '%', case when only_ok then 'There is no approved billable time to invoice in that period.' else 'There is no billable time to invoice in that period.' end; end if;
  insert into invoices (family_id, period_from, period_to, created_by, currency) values (fid, from_, to_, auth.uid(), (select currency from finance_settings where id = 1)) returning id into nid;
  update time_entries set invoice_id = nid where family_id = fid and billable and invoiced_at is null and invoice_id is null and worked_on between from_ and to_
    and (not only_ok or time_approved(user_id, worked_on));
  return nid;
end $$;

create or replace function invoice_entry(iid uuid, tid uuid, include boolean) returns void language plpgsql security definer set search_path = public as $$
declare i invoices; only_ok boolean := (select invoice_approved_time_only from finance_settings where id = 1);
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  select * into i from invoices where id = iid and status = 'draft';
  if i.id is null then raise exception 'That is not a draft.'; end if;
  if include and only_ok and exists (select 1 from time_entries where id = tid and not time_approved(user_id, worked_on)) then
    raise exception 'That time is not in an approved timesheet week.'; end if;
  update time_entries set invoice_id = case when include then iid end
  where id = tid and family_id = i.family_id and billable and invoiced_at is null and (invoice_id = iid or (include and invoice_id is null));
  if not found then raise exception 'That entry cannot be changed on this draft.'; end if;
end $$;

create or replace function submit_expenses(ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int; o record; lim numeric := (select expense_receipt_over from finance_settings where id = 1);
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  if exists (select 1 from expenses where id = any(ids) and (user_id is distinct from auth.uid() or status not in ('draft', 'returned'))) then
    raise exception 'Only your own claims that are not yet submitted can be submitted.';
  end if;
  if exists (select 1 from expenses where id = any(ids) and receipt_path is null and no_receipt_reason = '') then
    raise exception 'Attach a receipt to each claim, or say why there is none.';
  end if;
  if lim is not null and exists (select 1 from expenses where id = any(ids) and receipt_path is null and category <> 'mileage' and amount > lim) then
    raise exception 'A claim over % needs a receipt.', trim(to_char(lim, 'FM999999990.00'));
  end if;
  update expenses set status = 'submitted', submitted_at = now(), review_note = '', reviewed_by = null, reviewed_at = null, updated_at = now()
  where id = any(ids);
  get diagnostics n = row_count;
  if n > 0 then
    for o in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' and id <> auth.uid() loop
      perform notify(o.id, auth.uid(), 'expense', 'Expenses to review', null, '/family', '/advisor/expenses?tab=review');
    end loop;
  end if;
  return n;
end $$;

create or replace function review_expense(eid uuid, decision text, note_ text) returns void
language plpgsql security definer set search_path = public as $$
declare e expenses; lim numeric := (select expense_note_over from finance_settings where id = 1);
begin
  select * into e from expenses where id = eid;
  if e.id is null or not (is_ops() or can_decide_expense(e)) then raise exception 'Only Operations reviews expenses.'; end if;
  if e.status <> 'submitted' then raise exception 'This claim is not waiting for review.'; end if;
  if e.user_id = auth.uid() then raise exception 'Someone else has to review your own claims.'; end if;
  if not can_decide_expense(e) then raise exception 'Not allowed'; end if;
  if decision not in ('approve', 'return') then raise exception 'Approve or send back.'; end if;
  if decision = 'return' and trim(coalesce(note_, '')) = '' then raise exception 'Say why it is being sent back.'; end if;
  if decision = 'approve' and lim is not null and e.amount > lim and trim(coalesce(note_, '')) = '' then
    raise exception 'A claim over % needs a note saying why it is approved.', trim(to_char(lim, 'FM999999990.00')); end if;
  update expenses set status = case when decision = 'approve' then 'approved' else 'returned' end,
    reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(trim(coalesce(note_, '')), 1000), updated_at = now()
  where id = eid;
  perform notify(e.user_id, auth.uid(), 'expense',
    case when decision = 'approve' then 'An expense claim of yours was approved' else 'An expense claim of yours was sent back' end,
    null, '/family', '/advisor/expenses');
end $$;

-- ------------------------------------------------------------------ invoices with amounts (G7)

alter table invoices
  add column currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  add column amount numeric(12, 2),            -- fixed when issued
  add column due_on date,
  add column paid_at timestamptz,
  add column paid_ref text not null default '' check (length(paid_ref) <= 80);

-- Extra lines on an invoice: a fixed-fee instalment, or anything not from logged time.
create table invoice_extras (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices on delete cascade,
  line_id uuid references hour_lines on delete set null,   -- the fixed-fee line this is an instalment of
  description text not null check (length(btrim(description)) between 2 and 200),
  amount numeric(12, 2) not null check (amount between -10000000 and 10000000),
  position int not null default 0
);
alter table invoice_extras enable row level security;
revoke all on invoice_extras from anon, authenticated;

-- What an hour of an entry is billed at: its line's rate when billed by time; fixed-fee and non-billable lines add nothing per hour
-- (a fixed fee is invoiced as an extra line); time with no line, or a line with no rate, at the default rate.
create function entry_rate(t time_entries) returns numeric language sql stable security definer set search_path = public as $$
  select case when r.line_id is null then (select default_rate from finance_settings where id = 1) when r.billing = 'tm' then r.rate else 0 end
  from (select 1) x left join line_rates r on r.line_id = t.line_id
$$;

create function invoice_amount(iid uuid) returns numeric language sql stable security definer set search_path = public as $$
  select round(coalesce((select sum(t.hours * entry_rate(t)) from time_entries t where t.invoice_id = iid), 0)
    + coalesce((select sum(amount) from invoice_extras where invoice_id = iid), 0), 2)
$$;

create function invoice_detail(iid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', i.id, 'currency', i.currency, 'amount', coalesce(i.amount, invoice_amount(i.id)), 'due_on', i.due_on,
    'paid_at', i.paid_at, 'paid_ref', i.paid_ref, 'vat_rate', (select vat_rate from finance_settings where id = 1),
    'time', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'worked_on', t.worked_on, 'who', p.name, 'item', l.item, 'stage', l.stage,
        'hours', t.hours, 'rate', entry_rate(t), 'amount', round(t.hours * entry_rate(t), 2)) order by t.worked_on)
      from time_entries t join profiles p on p.id = t.user_id left join hour_lines l on l.id = t.line_id where t.invoice_id = i.id), '[]'::jsonb),
    'extras', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'description', x.description, 'amount', x.amount) order by x.position, x.id)
      from invoice_extras x where x.invoice_id = i.id), '[]'::jsonb),
    -- Fixed fees on this family's plan not yet invoiced in full, to add as an instalment.
    'fixed', coalesce((select jsonb_agg(jsonb_build_object('line_id', l.id, 'item', l.item, 'stage', l.stage, 'fixed_amount', r.fixed_amount,
        'invoiced', coalesce((select sum(x.amount) from invoice_extras x where x.line_id = l.id), 0)))
      from hour_lines l join line_rates r on r.line_id = l.id where l.family_id = i.family_id and r.billing = 'fixed' and r.fixed_amount > 0), '[]'::jsonb))
  from invoices i where i.id = iid and is_ops()
$$;

create function save_invoice_extra(iid uuid, x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  if not exists (select 1 from invoices where id = iid and status = 'draft') then raise exception 'That is not a draft.'; end if;
  if nullif(x->>'line_id', '') is not null and not exists (select 1 from hour_lines l join invoices i on i.family_id = l.family_id
    where l.id = (x->>'line_id')::uuid and i.id = iid) then raise exception 'That line is not on this family''s plan.'; end if;
  insert into invoice_extras (invoice_id, line_id, description, amount, position)
  values (iid, nullif(x->>'line_id', '')::uuid, btrim(x->>'description'), (x->>'amount')::numeric, (select coalesce(max(position), 0) + 1 from invoice_extras where invoice_id = iid))
  returning id into nid;
  return nid;
end $$;

create function delete_invoice_extra(xid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  delete from invoice_extras x using invoices i where x.id = xid and i.id = x.invoice_id and i.status = 'draft';
  if not found then raise exception 'Only a line on a draft can be removed.'; end if;
end $$;

create or replace function issue_invoice(iid uuid, ref_ text, note_ text default '') returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  if btrim(coalesce(ref_, '')) = '' then raise exception 'Give the invoice number from the accounts system.'; end if;
  update invoices set status = 'issued', ref = btrim(ref_), note = coalesce(btrim(note_), ''), issued_at = now(), amount = invoice_amount(iid),
    due_on = current_date + (select payment_days from finance_settings where id = 1)
  where id = iid and status = 'draft';
  if not found then raise exception 'That is not a draft.'; end if;
  update time_entries set invoiced_at = now(), invoice_ref = btrim(ref_) where invoice_id = iid;
end $$;

create function mark_invoice_paid(iid uuid, ref_ text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only the Ops lead invoices.'; end if;
  update invoices set paid_at = case when ref_ is null then null else now() end, paid_ref = coalesce(btrim(ref_), '') where id = iid and status = 'issued';
  if not found then raise exception 'Only an issued invoice can be marked paid.'; end if;
end $$;

-- invoices_list gains amounts (Ops only, as before).
drop function invoices_list(uuid);
create function invoices_list(fid uuid default null) returns table (id uuid, family_id uuid, family_name text, period_from date, period_to date, status text, ref text,
  note text, created_at timestamptz, issued_at timestamptz, hours numeric, entries bigint, currency text, amount numeric, due_on date, paid_at timestamptz, paid_ref text)
language sql stable security definer set search_path = public as $$
  select i.id, i.family_id, f.name, i.period_from, i.period_to, i.status, i.ref, i.note, i.created_at, i.issued_at,
    coalesce((select sum(t.hours) from time_entries t where t.invoice_id = i.id), 0), (select count(*) from time_entries t where t.invoice_id = i.id),
    i.currency, coalesce(i.amount, invoice_amount(i.id)), i.due_on, i.paid_at, i.paid_ref
  from invoices i join families f on f.id = i.family_id
  where is_ops() and (fid is null or i.family_id = fid)
  order by i.created_at desc
$$;

-- ------------------------------------------------------------------ the raw figures for revenue, profit and forecast (G4, G6)

-- Operations only. Hours are added up by family, plan line, person, month and overtime; the app works out the money.
create function finance_data() returns jsonb language sql stable security definer set search_path = public as $$
  select case when is_ops() then jsonb_build_object(
    'settings', (select to_jsonb(s) - 'id' from finance_settings s where s.id = 1),
    'families', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'stage', f.stage)) from families f), '[]'::jsonb),
    'lines', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'family_id', l.family_id, 'stage', l.stage, 'item', l.item, 'allocated', l.allocated,
        'billing', coalesce(r.billing, 'tm'), 'rate', r.rate, 'fixed_amount', coalesce(r.fixed_amount, 0), 'has_rate', r.line_id is not null))
      from hour_lines l left join line_rates r on r.line_id = l.id), '[]'::jsonb),
    'time', coalesce((select jsonb_agg(jsonb_build_object('family_id', x.family_id, 'line_id', x.line_id, 'user_id', x.user_id, 'month', x.m,
        'overtime', x.overtime, 'billable', x.billable, 'hours', x.h))
      from (select family_id, line_id, user_id, date_trunc('month', worked_on)::date m, overtime, billable, sum(hours) h
        from time_entries group by 1, 2, 3, 4, 5, 6) x), '[]'::jsonb),
    'costs', coalesce((select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'name', p.name, 'from', c.effective_from, 'cost_hour', c.cost_hour,
        'overtime_hour', c.overtime_hour) order by p.name, c.effective_from) from staff_costs c join profiles p on p.id = c.user_id), '[]'::jsonb),
    'overheads', coalesce((select jsonb_agg(jsonb_build_object('month', o.month, 'amount', o.amount, 'note', o.note) order by o.month) from overhead_months o), '[]'::jsonb),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('family_id', b.family_id, 'line_id', b.line_id, 'starts', b.starts, 'ends', b.ends, 'hours_day', b.hours_day))
      from time_bookings b where b.family_id is not null and b.ends >= current_date), '[]'::jsonb),
    'quotes', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'family_id', q.family_id, 'name', coalesce((select name from families where id = q.family_id), q.prospect),
        'status', q.status, 'total', quote_total(q.id), 'sent_at', q.sent_at)) from quotes q where q.status in ('sent', 'draft')), '[]'::jsonb),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('family_id', i.family_id, 'issued_at', i.issued_at, 'amount', i.amount, 'paid_at', i.paid_at))
      from invoices i where i.status = 'issued'), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'team_role', p.team_role) order by p.name)
      from profiles p where p.role = 'advisor' and p.status in ('active', 'invited')), '[]'::jsonb)
  ) end
$$;

-- ------------------------------------------------------------------ grants

revoke execute on function quote_json(quotes, boolean), quote_line_total(quote_lines), quote_total(uuid), quote_discount(uuid), budget_used(uuid, text),
  time_budget_guard(), time_approved(uuid, date), entry_rate(time_entries), invoice_amount(uuid) from public, anon, authenticated;
revoke execute on function is_sales(), can_quote(), quotes_list(), save_quote(uuid, jsonb), duplicate_quote(uuid), delete_quote(uuid), approve_quote_discount(uuid),
  send_quote(uuid, uuid[]), withdraw_quote(uuid), my_proposals(), decide_proposal(uuid, boolean, text), budgets_list(), save_budget(uuid, text, jsonb),
  delete_budget(uuid, text), save_line_rate(uuid, jsonb), save_staff_cost(uuid, jsonb), delete_staff_cost(uuid, date), save_overhead_month(date, numeric, text),
  rate_card_list(), save_rate(uuid, jsonb), delete_rate(uuid), finance_settings_get(), save_finance_settings(jsonb), invoice_detail(uuid),
  save_invoice_extra(uuid, jsonb), delete_invoice_extra(uuid), mark_invoice_paid(uuid, text), invoices_list(uuid), finance_data(),
  create_invoice_draft(uuid, date, date), invoice_entry(uuid, uuid, boolean), submit_expenses(uuid[]), review_expense(uuid, text, text), issue_invoice(uuid, text, text)
  from public, anon;
grant execute on function is_sales(), can_quote(), quotes_list(), save_quote(uuid, jsonb), duplicate_quote(uuid), delete_quote(uuid), approve_quote_discount(uuid),
  send_quote(uuid, uuid[]), withdraw_quote(uuid), my_proposals(), decide_proposal(uuid, boolean, text), budgets_list(), save_budget(uuid, text, jsonb),
  delete_budget(uuid, text), save_line_rate(uuid, jsonb), save_staff_cost(uuid, jsonb), delete_staff_cost(uuid, date), save_overhead_month(date, numeric, text),
  rate_card_list(), save_rate(uuid, jsonb), delete_rate(uuid), finance_settings_get(), save_finance_settings(jsonb), invoice_detail(uuid),
  save_invoice_extra(uuid, jsonb), delete_invoice_extra(uuid), mark_invoice_paid(uuid, text), invoices_list(uuid), finance_data(),
  create_invoice_draft(uuid, date, date), invoice_entry(uuid, uuid, boolean), submit_expenses(uuid[]), review_expense(uuid, text, text), issue_invoice(uuid, text, text)
  to authenticated;
