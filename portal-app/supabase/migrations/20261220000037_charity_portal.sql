-- 0037: Charity portal (D2). For a charity that families give to through Entruvant:
--   gifts and pledges: recorded by the family's Giving staff, with no amounts (giving never stores money).
--     The charity sees the family's name only if the family chose to be named on that gift; otherwise
--     "A family giving through Entruvant". It never sees members, answers or anything else of the family.
--   updates to donors: written by the charity, seen by the families that give to it (named or not).
--   a volunteer rota: slots the charity posts; members of giving families sign up, and are told that their
--     own name goes to the charity when they do. Nobody else in the family is shown to the charity.
--   due diligence documents: files the charity uploads into its own private folder, reviewed by Giving staff.
-- Everything goes through the functions below. Nobody has rights on the tables.

create function my_charity_id() returns uuid language sql stable security definer set search_path = public as
$$ select charity_id from profiles where id = auth.uid() and status = 'active' and role = 'charity' and mfa_ok() $$;
revoke execute on function my_charity_id() from public, anon;
grant execute on function my_charity_id() to authenticated;  -- the storage rules below run as the caller; it answers only about the caller

-- Giving staff: Ops, the Giving team, or a family's advisor or Giving advisor for that family.
create function giving_team() returns boolean language sql stable security definer set search_path = public as
$$ select is_staff() and exists (select 1 from profiles where id = auth.uid() and team_role in ('ops', 'giving')) $$;
revoke execute on function giving_team() from public, anon;
grant execute on function giving_team() to authenticated;

create table charity_gifts (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references charities on delete cascade,
  family_id uuid not null references families on delete cascade,
  kind text not null check (kind in ('gift', 'pledge', 'recurring')),
  purpose text not null default '' check (length(purpose) <= 200),
  gift_date date,
  status text not null default 'pledged' check (status in ('pledged', 'sent', 'received', 'thanked')),
  named boolean not null default false,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index charity_gifts_charity on charity_gifts (charity_id);
create index charity_gifts_family on charity_gifts (family_id);

-- Families who give to a charity (any gift or pledge on record).
create function gives_to(fid uuid, cid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from charity_gifts g where g.family_id = fid and g.charity_id = cid) $$;

revoke execute on function gives_to(uuid, uuid) from public, anon;

create table charity_updates (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references charities on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  body text not null check (length(trim(body)) between 1 and 8000),
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);
create index charity_updates_charity on charity_updates (charity_id);

create table volunteer_slots (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references charities on delete cascade,
  title text not null check (length(trim(title)) between 1 and 160),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  place text not null default '' check (length(place) <= 200),
  spots int not null check (spots between 1 and 200),
  details text not null default '' check (length(details) <= 2000),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index volunteer_slots_charity on volunteer_slots (charity_id);
create table volunteer_signups (
  slot_id uuid not null references volunteer_slots on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (slot_id, user_id)
);

create table charity_dd_items (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references charities on delete cascade,
  item text not null check (item in ('registration', 'accounts', 'annual_report', 'safeguarding', 'governance', 'other')),
  title text not null check (length(trim(title)) between 1 and 160),
  file_path text check (file_path is null or split_part(file_path, '/', 1) = charity_id::text),
  link text not null default '' check (link = '' or link ~ '^https://[^\s]+$'),
  note text not null default '' check (length(note) <= 2000),
  status text not null default 'provided' check (status in ('provided', 'reviewed', 'questions')),
  review_note text not null default '' check (length(review_note) <= 2000),
  updated_at timestamptz not null default now(),
  check (file_path is not null or link <> '')
);
create index charity_dd_items_charity on charity_dd_items (charity_id);

alter table charity_gifts enable row level security;
alter table charity_updates enable row level security;
alter table volunteer_slots enable row level security;
alter table volunteer_signups enable row level security;
alter table charity_dd_items enable row level security;
revoke all on charity_gifts, charity_updates, volunteer_slots, volunteer_signups, charity_dd_items from anon, authenticated;

-- ------------------------------------------------------------------ gifts and pledges

create function record_gift(gid uuid, cid uuid, fid uuid, kind_ text, purpose_ text, date_ date) returns uuid language plpgsql security definer set search_path = public as $$
declare r charity_gifts;
begin
  if gid is null then
    if not (giving_team() or is_giving_staff_of(fid)) then raise exception 'Giving staff record gifts.'; end if;
    if not exists (select 1 from charities where id = cid) then raise exception 'No such charity.'; end if;
    insert into charity_gifts (charity_id, family_id, kind, purpose, gift_date, created_by) values (cid, fid, kind_, coalesce(purpose_, ''), date_, auth.uid()) returning * into r;
  else
    select * into r from charity_gifts where id = gid;
    if r.id is null then raise exception 'No such gift.'; end if;
    if not (giving_team() or is_giving_staff_of(r.family_id)) then raise exception 'Giving staff record gifts.'; end if;
    update charity_gifts set kind = kind_, purpose = coalesce(purpose_, ''), gift_date = date_, updated_at = now() where id = gid returning * into r;
  end if;
  return r.id;
end $$;
revoke execute on function record_gift(uuid, uuid, uuid, text, text, date) from public, anon;
grant execute on function record_gift(uuid, uuid, uuid, text, text, date) to authenticated;

-- Gifts as each person may see them. The family name goes to the charity only when named.
create function gift_list() returns table (id uuid, charity_id uuid, charity_name text, family_id uuid, family_name text, kind text, purpose text,
  gift_date date, status text, named boolean, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare c uuid := my_charity_id(); f uuid := my_family_id(); staff boolean := is_staff(); gt boolean := giving_team();
begin
  return query select g.id, g.charity_id, ch.name,
      case when c is null then g.family_id end,
      case when c is null or g.named then fa.name end,
      g.kind, g.purpose, g.gift_date, g.status, g.named, g.updated_at
    from charity_gifts g join charities ch on ch.id = g.charity_id join families fa on fa.id = g.family_id
   where (c is not null and g.charity_id = c)
      or (f is not null and g.family_id = f)
      or (staff and (gt or is_giving_staff_of(g.family_id)))
   order by g.gift_date desc nulls first, g.created_at desc;
end $$;
revoke execute on function gift_list() from public, anon;
grant execute on function gift_list() to authenticated;

-- A family member chooses whether the charity sees the family's name on a gift.
create function set_gift_named(gid uuid, named_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  update charity_gifts set named = named_, updated_at = now() where id = gid and family_id = my_family_id() and my_role() = 'family';
  if not found then raise exception 'Only the family decides whether it is named.'; end if;
end $$;
revoke execute on function set_gift_named(uuid, boolean) from public, anon;
grant execute on function set_gift_named(uuid, boolean) to authenticated;

-- The charity marks a gift received or thanked; Giving staff may set any status. Thanks are passed to the family.
create function set_gift_status(gid uuid, status_ text) returns void language plpgsql security definer set search_path = public as $$
declare r charity_gifts; m record;
begin
  select * into r from charity_gifts where id = gid;
  if r.id is null then raise exception 'No such gift.'; end if;
  if status_ not in ('pledged', 'sent', 'received', 'thanked') then raise exception 'Unexpected status.'; end if;
  if not ((my_charity_id() = r.charity_id and status_ in ('received', 'thanked')) or giving_team() or is_giving_staff_of(r.family_id)) then
    raise exception 'Not allowed.';
  end if;
  update charity_gifts set status = status_, updated_at = now() where id = gid;
  if status_ = 'thanked' and r.status <> 'thanked' then
    for m in select id from profiles where family_id = r.family_id and role = 'family' and status = 'active' loop
      perform notify(m.id, auth.uid(), 'document', 'A charity you give to has said thank you', r.family_id, '/family/giving/charities', '/advisor/giving');
    end loop;
  end if;
end $$;
revoke execute on function set_gift_status(uuid, text) from public, anon;
grant execute on function set_gift_status(uuid, text) to authenticated;

-- ------------------------------------------------------------------ updates to donors

create function post_charity_update(title_ text, body_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := my_charity_id(); r charity_updates; m record;
begin
  if c is null then raise exception 'Only the charity posts its updates.'; end if;
  insert into charity_updates (charity_id, title, body, created_by) values (c, trim(title_), trim(body_), auth.uid()) returning * into r;
  for m in select p.id, p.family_id from profiles p where p.role = 'family' and p.status = 'active' and gives_to(p.family_id, c) loop
    perform notify(m.id, auth.uid(), 'document', 'An update from a charity you give to', m.family_id, '/family/giving/charities', '/advisor/giving');
  end loop;
  return r.id;
end $$;
revoke execute on function post_charity_update(text, text) from public, anon;
grant execute on function post_charity_update(text, text) to authenticated;

-- Updates: the charity its own; a family those of charities it gives to; staff all.
create function charity_update_list() returns table (id uuid, charity_id uuid, charity_name text, title text, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare c uuid := my_charity_id(); f uuid := my_family_id();
begin
  return query select u.id, u.charity_id, ch.name, u.title, u.body, u.created_at from charity_updates u join charities ch on ch.id = u.charity_id
   where (c is not null and u.charity_id = c) or (f is not null and my_role() = 'family' and gives_to(f, u.charity_id)) or is_staff()
   order by u.created_at desc;
end $$;
revoke execute on function charity_update_list() from public, anon;
grant execute on function charity_update_list() to authenticated;

create function delete_charity_update(uid_ uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from charity_updates where id = uid_ and charity_id = my_charity_id();
  if not found then raise exception 'Not allowed.'; end if;
end $$;
revoke execute on function delete_charity_update(uuid) from public, anon;
grant execute on function delete_charity_update(uuid) to authenticated;

-- ------------------------------------------------------------------ volunteer rota

create function save_volunteer_slot(sid uuid, title_ text, starts_ timestamptz, ends_ timestamptz, place_ text, spots_ int, details_ text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid := my_charity_id(); r volunteer_slots;
begin
  if c is null then raise exception 'Only the charity runs its rota.'; end if;
  if sid is null then
    insert into volunteer_slots (charity_id, title, starts_at, ends_at, place, spots, details) values (c, trim(title_), starts_, ends_, coalesce(place_, ''), spots_, coalesce(details_, '')) returning * into r;
  else
    update volunteer_slots set title = trim(title_), starts_at = starts_, ends_at = ends_, place = coalesce(place_, ''), spots = spots_, details = coalesce(details_, '')
     where id = sid and charity_id = c returning * into r;
    if r.id is null then raise exception 'No such slot.'; end if;
  end if;
  return r.id;
end $$;
revoke execute on function save_volunteer_slot(uuid, text, timestamptz, timestamptz, text, int, text) from public, anon;
grant execute on function save_volunteer_slot(uuid, text, timestamptz, timestamptz, text, int, text) to authenticated;

create function delete_volunteer_slot(sid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from volunteer_slots where id = sid and charity_id = my_charity_id();
  if not found then raise exception 'Not allowed.'; end if;
end $$;
revoke execute on function delete_volunteer_slot(uuid) from public, anon;
grant execute on function delete_volunteer_slot(uuid) to authenticated;

-- The rota. A family member sees slots of charities the family gives to, how many places are left and
-- whether they signed up. The charity sees who signed up (their name only). Staff see counts.
create function volunteer_rota() returns table (id uuid, charity_id uuid, charity_name text, title text, starts_at timestamptz, ends_at timestamptz,
  place text, spots int, details text, taken int, mine boolean, volunteers text[])
language plpgsql stable security definer set search_path = public as $$
declare c uuid := my_charity_id(); f uuid := my_family_id(); fam boolean := my_role() = 'family';
begin
  return query select s.id, s.charity_id, ch.name, s.title, s.starts_at, s.ends_at, s.place, s.spots, s.details,
      (select count(*)::int from volunteer_signups v where v.slot_id = s.id),
      exists (select 1 from volunteer_signups v where v.slot_id = s.id and v.user_id = auth.uid()),
      case when c is not null then (select coalesce(array_agg(p.name order by v.created_at), '{}') from volunteer_signups v join profiles p on p.id = v.user_id where v.slot_id = s.id) end
    from volunteer_slots s join charities ch on ch.id = s.charity_id
   where (c is not null and s.charity_id = c)
      or (fam and f is not null and gives_to(f, s.charity_id) and s.ends_at > now())
      or is_staff()
   order by s.starts_at;
end $$;
revoke execute on function volunteer_rota() from public, anon;
grant execute on function volunteer_rota() to authenticated;

create function volunteer(sid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
declare s volunteer_slots; f uuid := my_family_id();
begin
  select * into s from volunteer_slots where id = sid;
  if s.id is null or my_role() is distinct from 'family' or f is null or not gives_to(f, s.charity_id) then raise exception 'This slot is not open to you.'; end if;
  if not on_ then delete from volunteer_signups where slot_id = sid and user_id = auth.uid(); return; end if;
  if s.ends_at <= now() then raise exception 'This slot has passed.'; end if;
  perform 1 from volunteer_slots where id = sid for update;
  if (select count(*) from volunteer_signups where slot_id = sid) >= s.spots then raise exception 'This slot is full.'; end if;
  insert into volunteer_signups (slot_id, user_id) values (sid, auth.uid()) on conflict do nothing;
end $$;
revoke execute on function volunteer(uuid, boolean) from public, anon;
grant execute on function volunteer(uuid, boolean) to authenticated;

-- ------------------------------------------------------------------ due diligence documents

insert into storage.buckets (id, name, public, file_size_limit) values ('charity', 'charity', false, 25 * 1024 * 1024) on conflict (id) do nothing;

-- Upload into your own charity's folder only. Read: your own charity's files, or Giving staff. No changes or deletes from clients.
create policy charity_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'charity' and public.storage_family(name) is not null and public.storage_family(name) = public.my_charity_id()
);
create policy charity_download on storage.objects for select to authenticated using (
  bucket_id = 'charity' and (public.storage_family(name) = public.my_charity_id() or public.giving_team())
);

create function save_dd_item(iid uuid, item_ text, title_ text, file_path_ text, link_ text, note_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := my_charity_id(); r charity_dd_items; m record;
begin
  if c is null then raise exception 'Only the charity provides its documents.'; end if;
  if file_path_ is not null and split_part(file_path_, '/', 1) <> c::text then raise exception 'That file is not in your folder.'; end if;
  if iid is null then
    insert into charity_dd_items (charity_id, item, title, file_path, link, note) values (c, item_, trim(title_), file_path_, coalesce(link_, ''), coalesce(note_, '')) returning * into r;
  else
    update charity_dd_items set item = item_, title = trim(title_), file_path = coalesce(file_path_, file_path), link = coalesce(link_, ''), note = coalesce(note_, ''),
      status = 'provided', updated_at = now() where id = iid and charity_id = c returning * into r;
    if r.id is null then raise exception 'No such document.'; end if;
  end if;
  for m in select id from profiles where role = 'advisor' and status = 'active' and team_role = 'giving' loop
    perform notify(m.id, auth.uid(), 'document', (select name from charities where id = c) || ' provided a due diligence document', null, '/family', '/advisor/charities/' || c);
  end loop;
  return r.id;
end $$;
revoke execute on function save_dd_item(uuid, text, text, text, text, text) from public, anon;
grant execute on function save_dd_item(uuid, text, text, text, text, text) to authenticated;

create function dd_items(cid uuid) returns setof charity_dd_items language plpgsql stable security definer set search_path = public as $$
declare c uuid := coalesce(my_charity_id(), case when giving_team() then cid end);
begin
  if c is null then raise exception 'Due diligence documents are for the charity and the Giving team.'; end if;
  return query select * from charity_dd_items d where d.charity_id = c order by d.item, d.updated_at desc;
end $$;
revoke execute on function dd_items(uuid) from public, anon;
grant execute on function dd_items(uuid) to authenticated;

create function review_dd_item(iid uuid, status_ text, note_ text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not giving_team() then raise exception 'The Giving team reviews documents.'; end if;
  if status_ not in ('provided', 'reviewed', 'questions') then raise exception 'Unexpected status.'; end if;
  update charity_dd_items set status = status_, review_note = coalesce(note_, ''), updated_at = now() where id = iid;
  if not found then raise exception 'No such document.'; end if;
end $$;
revoke execute on function review_dd_item(uuid, text, text) from public, anon;
grant execute on function review_dd_item(uuid, text, text) to authenticated;

-- Staff: every charity with its gifts, updates and documents awaiting review.
create function staff_charities() returns table (id uuid, name text, gifts int, families int, to_review int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'For the team.'; end if;
  return query select c.id, c.name, (select count(*)::int from charity_gifts g where g.charity_id = c.id),
    (select count(distinct g.family_id)::int from charity_gifts g where g.charity_id = c.id),
    (select count(*)::int from charity_dd_items d where d.charity_id = c.id and d.status = 'provided')
    from charities c order by c.name;
end $$;
revoke execute on function staff_charities() from public, anon;
grant execute on function staff_charities() to authenticated;
