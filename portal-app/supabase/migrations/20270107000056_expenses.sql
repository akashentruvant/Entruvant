-- Expenses (G5, first part): any member of staff claims back what they have spent for the firm.
--
-- A claim is a draft until its owner submits it; Operations then approves it or sends it back with a reason,
-- and marks approved claims paid once the money has gone out (the payment itself happens in the bank, not here).
--
-- Who sees what:
--   the person who spent it: their own claims, with amounts and receipts, always.
--   Operations: every submitted claim, with amounts and receipts, and decides on them.
--   nobody approves or pays their own claim, not even Operations: a second Operations lead has to.
--   other staff, families, partners, charities: nothing. A claim charged to a family is never shown to that family,
--   nor to the family's other advisers.
-- Kept when the person leaves (the record is the firm's, for its accounts): their name is kept with the claim.
-- Tables are closed; everything goes through the functions below.

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('task', 'message', 'comment', 'document', 'community', 'due', 'request', 'academy', 'form', 'feedback', 'expense'));

create table expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles on delete set null,
  claimant_name text not null check (length(claimant_name) between 1 and 200),
  family_id uuid references families on delete set null,
  spent_on date not null,
  category text not null check (category in ('travel', 'mileage', 'accommodation', 'meals', 'hospitality', 'venue', 'gifts', 'software', 'office', 'training', 'other')),
  description text not null check (length(description) between 1 and 300),
  merchant text not null default '' check (length(merchant) <= 120),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 100000),
  currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  receipt_path text check (receipt_path is null or length(receipt_path) <= 300),
  receipt_name text check (receipt_name is null or length(receipt_name) <= 200),
  receipt_type text check (receipt_type is null or length(receipt_type) <= 100),
  receipt_size int check (receipt_size is null or receipt_size between 0 and 26214400),
  no_receipt_reason text not null default '' check (length(no_receipt_reason) <= 300),
  status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'returned', 'paid')),
  submitted_at timestamptz,
  reviewed_by uuid references profiles on delete set null,
  reviewed_at timestamptz,
  review_note text not null default '' check (length(review_note) <= 1000),
  paid_by uuid references profiles on delete set null,
  paid_at timestamptz,
  paid_ref text not null default '' check (length(paid_ref) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on expenses (user_id, spent_on desc);
create index on expenses (status, submitted_at);
alter table expenses enable row level security;
revoke all on expenses from anon, authenticated;

create function expense_json(e expenses) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', e.id, 'user_id', e.user_id, 'claimant_name', e.claimant_name, 'family_id', e.family_id,
    'family_name', (select name from families where id = e.family_id),
    'spent_on', e.spent_on, 'category', e.category, 'description', e.description, 'merchant', e.merchant,
    'amount', e.amount, 'currency', e.currency,
    'receipt_path', e.receipt_path, 'receipt_name', e.receipt_name, 'receipt_type', e.receipt_type, 'receipt_size', e.receipt_size,
    'no_receipt_reason', e.no_receipt_reason, 'status', e.status, 'submitted_at', e.submitted_at,
    'reviewed_by_name', case when e.reviewed_by is null then null else name_of(e.reviewed_by) end, 'reviewed_at', e.reviewed_at, 'review_note', e.review_note,
    'paid_by_name', case when e.paid_by is null then null else name_of(e.paid_by) end, 'paid_at', e.paid_at, 'paid_ref', e.paid_ref,
    'created_at', e.created_at, 'updated_at', e.updated_at)
$$;

-- Save a new claim, or change one of your own that has not been submitted (or was sent back).
-- The receipt is uploaded first into your own folder of the receipts store; its path is passed in here.
create function save_expense(eid uuid, x jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare me profiles; e expenses; fam uuid; spent date; amt numeric; cur text; rpath text; id_ uuid;
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  select * into me from profiles where id = auth.uid();
  if eid is not null then
    select * into e from expenses where id = eid;
    if e.id is null or e.user_id is distinct from me.id then raise exception 'Not allowed'; end if;
    if e.status not in ('draft', 'returned') then raise exception 'This claim has been submitted. Withdraw it first to change it.'; end if;
  end if;
  fam := nullif(x->>'family_id', '')::uuid;
  if fam is not null and not (is_advisor_of(fam) or is_ops()) then raise exception 'Not a family you look after.'; end if;
  spent := (x->>'spent_on')::date;
  if spent is null or spent > current_date then raise exception 'Give the date you spent it, not a date in the future.'; end if;
  if spent < current_date - 730 then raise exception 'That is more than two years ago. Ask Operations.'; end if;
  amt := round((x->>'amount')::numeric, 2);
  if amt is null or amt <= 0 then raise exception 'Give the amount spent.'; end if;
  cur := upper(coalesce(nullif(x->>'currency', ''), 'GBP'));
  rpath := nullif(x->>'receipt_path', '');
  if rpath is not null and split_part(rpath, '/', 1) <> me.id::text then raise exception 'That receipt is not yours.'; end if;
  if eid is null then
    insert into expenses (user_id, claimant_name, family_id, spent_on, category, description, merchant, amount, currency,
      receipt_path, receipt_name, receipt_type, receipt_size, no_receipt_reason)
    values (me.id, me.name, fam, spent, x->>'category', trim(coalesce(x->>'description', '')), trim(coalesce(x->>'merchant', '')), amt, cur,
      rpath, nullif(x->>'receipt_name', ''), nullif(x->>'receipt_type', ''), nullif(x->>'receipt_size', '')::int, trim(coalesce(x->>'no_receipt_reason', '')))
    returning id into id_;
  else
    update expenses set family_id = fam, spent_on = spent, category = x->>'category', description = trim(coalesce(x->>'description', '')),
      merchant = trim(coalesce(x->>'merchant', '')), amount = amt, currency = cur,
      receipt_path = rpath, receipt_name = nullif(x->>'receipt_name', ''), receipt_type = nullif(x->>'receipt_type', ''),
      receipt_size = nullif(x->>'receipt_size', '')::int, no_receipt_reason = trim(coalesce(x->>'no_receipt_reason', '')), updated_at = now()
    where id = eid returning id into id_;
  end if;
  return id_;
end $$;

-- Delete one of your own claims that has not been submitted.
create function delete_expense(eid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  delete from expenses where id = eid and user_id = auth.uid() and status in ('draft', 'returned');
  if not found then raise exception 'Only a claim you have not submitted can be deleted.'; end if;
end $$;

-- Submit your claims. Each needs a receipt, or a reason there is none.
-- Operations is told there are claims to review; never how much or what for.
create function submit_expenses(ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int; o record;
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
    for o in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' and id <> auth.uid() loop
      perform notify(o.id, auth.uid(), 'expense', 'Expenses to review', null, '/family', '/advisor/expenses?tab=review');
    end loop;
  end if;
  return n;
end $$;

-- Take back a submitted claim that has not yet been decided, to change it.
create function withdraw_expense(eid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Not allowed'; end if;
  update expenses set status = 'draft', submitted_at = null, updated_at = now() where id = eid and user_id = auth.uid() and status = 'submitted';
  if not found then raise exception 'Only a claim waiting for review can be withdrawn.'; end if;
end $$;

-- My own claims, every status.
create function my_expenses() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(expense_json(e) order by e.spent_on desc, e.created_at desc), '[]')
  from expenses e where e.user_id = auth.uid() and is_staff()
$$;

-- Operations: every claim that has been submitted, whoever made it. Drafts stay private to their owner.
create function team_expenses() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(expense_json(e) || jsonb_build_object('mine', e.user_id = auth.uid()) order by e.submitted_at desc nulls last), '[]')
  from expenses e where is_ops() and e.status <> 'draft'
$$;

-- Operations: approve a claim, or send it back with a reason. Never your own.
create function review_expense(eid uuid, decision text, note_ text) returns void
language plpgsql security definer set search_path = public as $$
declare e expenses;
begin
  if not is_ops() then raise exception 'Only Operations reviews expenses.'; end if;
  select * into e from expenses where id = eid;
  if e.id is null or e.status <> 'submitted' then raise exception 'This claim is not waiting for review.'; end if;
  if e.user_id = auth.uid() then raise exception 'Someone else has to review your own claims.'; end if;
  if decision not in ('approve', 'return') then raise exception 'Approve or send back.'; end if;
  if decision = 'return' and trim(coalesce(note_, '')) = '' then raise exception 'Say why it is being sent back.'; end if;
  update expenses set status = case when decision = 'approve' then 'approved' else 'returned' end,
    reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(trim(coalesce(note_, '')), 1000), updated_at = now()
  where id = eid;
  perform notify(e.user_id, auth.uid(), 'expense',
    case when decision = 'approve' then 'An expense claim of yours was approved' else 'An expense claim of yours was sent back' end,
    null, '/family', '/advisor/expenses');
end $$;

-- Operations: mark approved claims paid, with the payment reference. Never your own.
create function pay_expenses(ids uuid[], ref text) returns int
language plpgsql security definer set search_path = public as $$
declare n int; u record;
begin
  if not is_ops() then raise exception 'Only Operations marks expenses paid.'; end if;
  if exists (select 1 from expenses where id = any(ids) and (status <> 'approved' or user_id = auth.uid())) then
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

-- In "Download my information".
create function export_my_expenses() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(expense_json(e) - 'receipt_path' order by e.spent_on), '[]') from expenses e where e.user_id = auth.uid()
$$;

revoke execute on function expense_json(expenses) from public, anon, authenticated;
revoke execute on function save_expense(uuid, jsonb), delete_expense(uuid), submit_expenses(uuid[]), withdraw_expense(uuid), my_expenses(),
  team_expenses(), review_expense(uuid, text, text), pay_expenses(uuid[], text), export_my_expenses() from public, anon;
grant execute on function save_expense(uuid, jsonb), delete_expense(uuid), submit_expenses(uuid[]), withdraw_expense(uuid), my_expenses(),
  team_expenses(), review_expense(uuid, text, text), pay_expenses(uuid[], text), export_my_expenses() to authenticated;

-- ------------------------------------------------------------------ receipts

insert into storage.buckets (id, name, public, file_size_limit) values ('receipts', 'receipts', false, 10 * 1024 * 1024) on conflict (id) do nothing;

-- May the caller read this receipt? Its owner, or Operations once the claim is submitted.
create function can_read_receipt(object_name text) returns boolean language sql stable security definer set search_path = public as $$
  select is_staff() and (public.storage_family(object_name) = auth.uid()
    or (is_ops() and exists (select 1 from expenses where receipt_path = object_name and status <> 'draft')))
$$;
revoke execute on function can_read_receipt(text) from public, anon;
grant execute on function can_read_receipt(text) to authenticated;

-- A receipt on a claim that has been submitted stays: it is the evidence for the payment.
create function receipt_locked(object_name text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from expenses where receipt_path = object_name and status in ('submitted', 'approved', 'paid'))
$$;
revoke execute on function receipt_locked(text) from public, anon;
grant execute on function receipt_locked(text) to authenticated;

-- Staff upload and remove only in their own folder.
create policy receipts_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'receipts' and public.is_staff() and public.storage_family(name) = auth.uid()
);
create policy receipts_delete on storage.objects for delete to authenticated using (
  bucket_id = 'receipts' and public.storage_family(name) = auth.uid() and not public.receipt_locked(name)
);
create policy receipts_read on storage.objects for select to authenticated using (
  bucket_id = 'receipts' and public.can_read_receipt(name)
);
