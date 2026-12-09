-- 0036: Partner portal (D1). For each partner (a forum, foundation, church network or firm that introduces families):
--   the opportunity (why the partnership exists and what it offers their community),
--   the agreement outline (the main terms in plain words; the signed agreement stays outside the portal),
--   a joint plan (tasks either side can add and tick, each owned by the partner or by Entruvant),
--   impact (counts only, from the families they introduced: never names of members, answers or documents),
--   co-branded documents (written in the portal, shown under both names, published when ready).
-- Sales (Heath) and Ops edit; every staff member can read; the partner's own users read their partnership only.
-- Everything goes through the functions below. Nobody has rights on the tables.

create function partner_editor() returns boolean language sql stable security definer set search_path = public as
$$ select mfa_ok() and exists (select 1 from profiles where id = auth.uid() and role = 'advisor' and status = 'active' and team_role in ('ops', 'sales')) $$;
revoke execute on function partner_editor() from public, anon;

-- Which partnership the caller may read: their own as a partner; any as staff.
create function partner_scope(pid uuid) returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if my_partner_id() is not null then
    if pid is not null and pid <> my_partner_id() then raise exception 'Not your partnership.'; end if;
    return my_partner_id();
  end if;
  if is_staff() and mfa_ok() and pid is not null and exists (select 1 from partners where id = pid) then return pid; end if;
  raise exception 'Not available.';
end $$;
revoke execute on function partner_scope(uuid) from public, anon;

create table partner_workspaces (
  partner_id uuid primary key references partners on delete cascade,
  opportunity text not null default '' check (length(opportunity) <= 4000),
  agreement jsonb not null default '[]' check (jsonb_typeof(agreement) = 'array' and jsonb_array_length(agreement) <= 12),
  lead_id uuid references profiles on delete set null,
  updated_at timestamptz not null default now()
);
create table partner_plan_items (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partners on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  owner text not null check (owner in ('partner', 'entruvant')),
  due date,
  done_at timestamptz,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);
create index partner_plan_items_partner on partner_plan_items (partner_id);
create table partner_docs (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partners on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  kind text not null check (kind in ('overview', 'invitation', 'report', 'agreement', 'other')),
  body text not null default '' check (length(body) <= 40000),
  published boolean not null default false,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index partner_docs_partner on partner_docs (partner_id);
alter table partner_workspaces enable row level security;
alter table partner_plan_items enable row level security;
alter table partner_docs enable row level security;
revoke all on partner_workspaces, partner_plan_items, partner_docs from anon, authenticated;

-- Agreement outline: up to twelve short sections, each a heading and its text.
create function partner_agreement_ok(a jsonb) returns boolean language plpgsql immutable set search_path = public as $$
declare x jsonb;
begin
  for x in select jsonb_array_elements(a) loop
    if jsonb_typeof(x) <> 'object' or (select count(*) from jsonb_object_keys(x) k where k not in ('heading', 'text')) > 0
       or length(coalesce(x ->> 'heading', '')) not between 1 and 120 or length(coalesce(x ->> 'text', '')) > 1500 then
      raise exception 'Each part of the agreement outline needs a heading (and at most 1,500 characters of text).';
    end if;
  end loop;
  return true;
end $$;

create function partner_workspace(pid uuid) returns table (partner_id uuid, partner_name text, opportunity text, agreement jsonb, lead_id uuid, lead_name text, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare p uuid := partner_scope(pid);
begin
  return query select pa.id, pa.name, coalesce(w.opportunity, ''), coalesce(w.agreement, '[]'::jsonb), w.lead_id, pr.name, w.updated_at
    from partners pa left join partner_workspaces w on w.partner_id = pa.id left join profiles pr on pr.id = w.lead_id where pa.id = p;
end $$;
revoke execute on function partner_workspace(uuid) from public, anon;
grant execute on function partner_workspace(uuid) to authenticated;

create function save_partner_workspace(pid uuid, opportunity_ text, agreement_ jsonb, lead_ uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not partner_editor() then raise exception 'Sales and Operations edit partnerships.'; end if;
  if not exists (select 1 from partners where id = pid) then raise exception 'No such partner.'; end if;
  perform partner_agreement_ok(coalesce(agreement_, '[]'));
  if lead_ is not null and not exists (select 1 from profiles where id = lead_ and role = 'advisor' and status = 'active') then raise exception 'The lead must be on the team.'; end if;
  insert into partner_workspaces (partner_id, opportunity, agreement, lead_id) values (pid, coalesce(opportunity_, ''), coalesce(agreement_, '[]'), lead_)
  on conflict (partner_id) do update set opportunity = excluded.opportunity, agreement = excluded.agreement, lead_id = excluded.lead_id, updated_at = now();
end $$;
revoke execute on function save_partner_workspace(uuid, text, jsonb, uuid) from public, anon;
grant execute on function save_partner_workspace(uuid, text, jsonb, uuid) to authenticated;

-- Joint plan.
create function partner_plan(pid uuid) returns table (id uuid, title text, owner text, due date, done_at timestamptz, created_by_name text, created_at timestamptz, mine boolean)
language plpgsql stable security definer set search_path = public as $$
declare p uuid := partner_scope(pid);
begin
  return query select i.id, i.title, i.owner, i.due, i.done_at, name_of(i.created_by), i.created_at, i.created_by = auth.uid()
    from partner_plan_items i where i.partner_id = p order by (i.done_at is not null), i.due nulls last, i.created_at;
end $$;
revoke execute on function partner_plan(uuid) from public, anon;
grant execute on function partner_plan(uuid) to authenticated;

-- Add or change an item. The partner's users may add items and change their own; editors change any.
create function save_partner_plan_item(item uuid, pid uuid, title_ text, owner_ text, due_ date) returns uuid language plpgsql security definer set search_path = public as $$
declare p uuid; r partner_plan_items; lead uuid; me uuid := auth.uid();
begin
  if item is null then
    p := partner_scope(pid);
    if my_partner_id() is null and not partner_editor() then raise exception 'Sales and Operations edit partnerships.'; end if;
    insert into partner_plan_items (partner_id, title, owner, due, created_by) values (p, trim(title_), owner_, due_, me) returning * into r;
    if my_partner_id() is not null then
      select lead_id into lead from partner_workspaces where partner_id = p;
      perform notify(coalesce(lead, (select id from profiles where team_role = 'sales' and status = 'active' limit 1)), me, 'task',
        (select name from partners where id = p) || ' added to the joint plan', null, '/partner/plan', '/advisor/partners/' || p);
    end if;
  else
    select * into r from partner_plan_items where id = item;
    if r.id is null then raise exception 'No such item.'; end if;
    p := partner_scope(r.partner_id);
    if not (partner_editor() or (my_partner_id() = r.partner_id and r.created_by = me)) then raise exception 'You can change only the items you added.'; end if;
    update partner_plan_items set title = trim(title_), owner = owner_, due = due_ where id = item returning * into r;
  end if;
  return r.id;
end $$;
revoke execute on function save_partner_plan_item(uuid, uuid, text, text, date) from public, anon;
grant execute on function save_partner_plan_item(uuid, uuid, text, text, date) to authenticated;

-- Either side ticks any item in the plan.
create function set_partner_plan_done(item uuid, done_ boolean) returns void language plpgsql security definer set search_path = public as $$
declare r partner_plan_items;
begin
  select * into r from partner_plan_items where id = item;
  if r.id is null then raise exception 'No such item.'; end if;
  perform partner_scope(r.partner_id);
  if my_partner_id() is null and not partner_editor() then raise exception 'Sales and Operations edit partnerships.'; end if;
  update partner_plan_items set done_at = case when done_ then coalesce(done_at, now()) end where id = item;
end $$;
revoke execute on function set_partner_plan_done(uuid, boolean) from public, anon;
grant execute on function set_partner_plan_done(uuid, boolean) to authenticated;

create function delete_partner_plan_item(item uuid) returns void language plpgsql security definer set search_path = public as $$
declare r partner_plan_items;
begin
  select * into r from partner_plan_items where id = item;
  if r.id is null then raise exception 'No such item.'; end if;
  perform partner_scope(r.partner_id);
  if not (partner_editor() or (my_partner_id() = r.partner_id and r.created_by = auth.uid())) then raise exception 'You can remove only the items you added.'; end if;
  delete from partner_plan_items where id = item;
end $$;
revoke execute on function delete_partner_plan_item(uuid) from public, anon;
grant execute on function delete_partner_plan_item(uuid) to authenticated;

-- Impact: counts from the families this partner introduced. Partners already see each family's name and stage.
-- Members, lessons and badges are totals across families, so the partner sees them only once three or more
-- families are in: with one or two, a total would describe one family.
create function partner_impact(pid uuid) returns table (introductions int, families int, members int, in_stage jsonb, lessons int, badges int)
language plpgsql stable security definer set search_path = public as $$
declare p uuid := partner_scope(pid); open_ boolean; fams uuid[]; f int; m int; l int; b int; st jsonb;
begin
  select array_agg(id) into fams from families where partner_id = p;
  f := coalesce(cardinality(fams), 0);
  open_ := my_partner_id() is null or f >= 3;
  select count(*) into m from profiles where family_id = any (coalesce(fams, '{}')) and role = 'family' and status = 'active';
  select count(*) into l from lesson_progress where family_id = any (coalesce(fams, '{}'));
  select count(*) into b from course_badges where family_id = any (coalesce(fams, '{}'));
  select coalesce(jsonb_object_agg(stage, n), '{}') into st from (select stage::text, count(*)::int n from families where partner_id = p group by stage) s;
  return query select (select count(*)::int from introductions where partner_id = p), f,
    case when open_ then m end, st, case when open_ then l end, case when open_ then b end;
end $$;
revoke execute on function partner_impact(uuid) from public, anon;
grant execute on function partner_impact(uuid) to authenticated;

-- Co-branded documents. Partners see published ones only.
create function partner_docs_list(pid uuid) returns setof partner_docs language plpgsql stable security definer set search_path = public as $$
declare p uuid := partner_scope(pid);
begin
  return query select * from partner_docs d where d.partner_id = p and (d.published or my_partner_id() is null) order by d.updated_at desc;
end $$;
revoke execute on function partner_docs_list(uuid) from public, anon;
grant execute on function partner_docs_list(uuid) to authenticated;

create function save_partner_doc(doc uuid, pid uuid, title_ text, kind_ text, body_ text, published_ boolean) returns uuid language plpgsql security definer set search_path = public as $$
declare r partner_docs;
begin
  if not partner_editor() then raise exception 'Sales and Operations write partner documents.'; end if;
  if doc is null then
    if not exists (select 1 from partners where id = pid) then raise exception 'No such partner.'; end if;
    insert into partner_docs (partner_id, title, kind, body, published, created_by) values (pid, trim(title_), kind_, coalesce(body_, ''), coalesce(published_, false), auth.uid()) returning * into r;
  else
    update partner_docs set title = trim(title_), kind = kind_, body = coalesce(body_, ''), published = coalesce(published_, false), updated_at = now() where id = doc returning * into r;
    if r.id is null then raise exception 'No such document.'; end if;
  end if;
  return r.id;
end $$;
revoke execute on function save_partner_doc(uuid, uuid, text, text, text, boolean) from public, anon;
grant execute on function save_partner_doc(uuid, uuid, text, text, text, boolean) to authenticated;

create function delete_partner_doc(doc uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not partner_editor() then raise exception 'Sales and Operations write partner documents.'; end if;
  delete from partner_docs where id = doc;
end $$;
revoke execute on function delete_partner_doc(uuid) from public, anon;
grant execute on function delete_partner_doc(uuid) to authenticated;

-- Staff: every partnership, with how many families it introduced and how much of the plan is open.
create function staff_partners() returns table (id uuid, name text, families int, open_items int, lead_name text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'For the team.'; end if;
  return query select p.id, p.name, (select count(*)::int from families f where f.partner_id = p.id),
    (select count(*)::int from partner_plan_items i where i.partner_id = p.id and i.done_at is null), name_of(w.lead_id)
    from partners p left join partner_workspaces w on w.partner_id = p.id order by p.name;
end $$;
revoke execute on function staff_partners() from public, anon;
grant execute on function staff_partners() to authenticated;
