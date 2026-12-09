-- Charity portal, phase 1: what a charity needs before the first real one is invited.
--   * A profile: mission, registration, website, causes, regions (families giving to the charity see these),
--     and a contact (the charity and the team only).
--   * Due diligence as a checklist: each document can carry a "valid until" date; the charity and the
--     Giving team are reminded thirty days before and on the day it lapses. The Giving team approves a charity.
--   * A message thread between each charity and the Giving team.
--   * Bell notifications (and, through notify-email, emails) for charity users. They say that something
--     happened, never the detail, and never which family.
-- Two-step for charities and partners is parked.

-- ------------------------------------------------------------------ notifications for charity users

-- Every active user of a charity. notify() itself stays for families and staff.
create function notify_charity(cid uuid, actor uuid, k text, t text, link text) returns void
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  for m in select id from profiles where charity_id = cid and role = 'charity' and status = 'active' and id is distinct from actor loop
    insert into notifications (user_id, kind, title, link) values (m.id, k, left(t, 200), link);
  end loop;
end $$;
revoke execute on function notify_charity(uuid, uuid, text, text, text) from public, anon, authenticated;

-- The Giving team (Giving and Operations), for things a charity sends to Entruvant.
create function notify_giving_team(actor uuid, k text, t text, link text) returns void
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  for m in select id from profiles where role = 'advisor' and status = 'active' and team_role in ('giving', 'ops') loop
    perform notify(m.id, actor, k, t, null, '/family', link);
  end loop;
end $$;
revoke execute on function notify_giving_team(uuid, text, text, text) from public, anon, authenticated;

-- A gift or pledge recorded for a charity: the charity is told one has arrived, not from whom.
create or replace function record_gift(gid uuid, cid uuid, fid uuid, kind_ text, purpose_ text, date_ date) returns uuid language plpgsql security definer set search_path = public as $$
declare r charity_gifts;
begin
  if gid is null then
    if not (giving_team() or is_giving_staff_of(fid)) then raise exception 'Giving staff record gifts.'; end if;
    if not exists (select 1 from charities where id = cid) then raise exception 'No such charity.'; end if;
    insert into charity_gifts (charity_id, family_id, kind, purpose, gift_date, created_by) values (cid, fid, kind_, coalesce(purpose_, ''), date_, auth.uid()) returning * into r;
    perform notify_charity(cid, auth.uid(), 'document', 'A family has made a gift or pledge through Entruvant', '/charity');
  else
    select * into r from charity_gifts where id = gid;
    if r.id is null then raise exception 'No such gift.'; end if;
    if not (giving_team() or is_giving_staff_of(r.family_id)) then raise exception 'Giving staff record gifts.'; end if;
    update charity_gifts set kind = kind_, purpose = coalesce(purpose_, ''), gift_date = date_, updated_at = now() where id = gid returning * into r;
  end if;
  return r.id;
end $$;

-- ------------------------------------------------------------------ profile and approval

alter table charities add column approved_at timestamptz, add column approved_by uuid references profiles on delete set null;

create table charity_profiles (
  charity_id uuid primary key references charities on delete cascade,
  mission text not null default '' check (length(mission) <= 2000),
  registration text not null default '' check (length(registration) <= 60),
  website text not null default '' check (website = '' or website ~ '^https://[^\s]+$'),
  causes text not null default '' check (length(causes) <= 200),
  regions text not null default '' check (length(regions) <= 200),
  contact_name text not null default '' check (length(contact_name) <= 120),
  contact_email text not null default '' check (contact_email = '' or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  updated_at timestamptz not null default now()
);
alter table charity_profiles enable row level security;
revoke all on charity_profiles from anon, authenticated;

-- The charity itself and staff see everything; members of a family that gives to the charity see
-- the public part (no contact). Anyone else: nothing.
create function charity_profile(cid uuid) returns table (charity_id uuid, name text, mission text, registration text, website text,
  causes text, regions text, contact_name text, contact_email text, approved boolean, approved_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare c uuid := coalesce(my_charity_id(), cid); inner_ boolean;
begin
  inner_ := coalesce(my_charity_id() = c, false) or is_staff();
  if c is null then raise exception 'Not allowed.'; end if;
  if not (inner_ or coalesce(my_role() = 'family' and gives_to(my_family_id(), c), false)) then raise exception 'Not allowed.'; end if;
  return query select ch.id, ch.name, coalesce(p.mission, ''), coalesce(p.registration, ''), coalesce(p.website, ''), coalesce(p.causes, ''), coalesce(p.regions, ''),
      case when inner_ then coalesce(p.contact_name, '') else '' end, case when inner_ then coalesce(p.contact_email, '') else '' end,
      ch.approved_at is not null, ch.approved_at, p.updated_at
    from charities ch left join charity_profiles p on p.charity_id = ch.id where ch.id = c;
end $$;
revoke execute on function charity_profile(uuid) from public, anon;
grant execute on function charity_profile(uuid) to authenticated;

create function save_charity_profile(cid uuid, mission_ text, registration_ text, website_ text, causes_ text, regions_ text, contact_name_ text, contact_email_ text)
returns void language plpgsql security definer set search_path = public as $$
declare c uuid := coalesce(my_charity_id(), case when giving_team() then cid end);
begin
  if c is null then raise exception 'The charity and the Giving team edit the profile.'; end if;
  insert into charity_profiles (charity_id, mission, registration, website, causes, regions, contact_name, contact_email)
  values (c, trim(coalesce(mission_, '')), trim(coalesce(registration_, '')), trim(coalesce(website_, '')), trim(coalesce(causes_, '')), trim(coalesce(regions_, '')),
          trim(coalesce(contact_name_, '')), lower(trim(coalesce(contact_email_, ''))))
  on conflict (charity_id) do update set mission = excluded.mission, registration = excluded.registration, website = excluded.website, causes = excluded.causes,
    regions = excluded.regions, contact_name = excluded.contact_name, contact_email = excluded.contact_email, updated_at = now();
end $$;
revoke execute on function save_charity_profile(uuid, text, text, text, text, text, text, text) from public, anon;
grant execute on function save_charity_profile(uuid, text, text, text, text, text, text, text) to authenticated;

create function approve_charity(cid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not giving_team() then raise exception 'The Giving team approves charities.'; end if;
  update charities set approved_at = case when on_ then coalesce(approved_at, now()) end, approved_by = case when on_ then auth.uid() end where id = cid;
  if not found then raise exception 'No such charity.'; end if;
  perform notify_charity(cid, auth.uid(), 'document',
    case when on_ then 'Entruvant has approved your due diligence' else 'Entruvant has paused your approval' end, '/charity/documents');
end $$;
revoke execute on function approve_charity(uuid, boolean) from public, anon;
grant execute on function approve_charity(uuid, boolean) to authenticated;

-- ------------------------------------------------------------------ due diligence: validity and reminders

alter table charity_dd_items add column expires_on date, add column reminded_soon_at timestamptz, add column reminded_lapsed_at timestamptz;

drop function save_dd_item(uuid, text, text, text, text, text);
create function save_dd_item(iid uuid, item_ text, title_ text, file_path_ text, link_ text, note_ text, expires_ date) returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := my_charity_id(); r charity_dd_items;
begin
  if c is null then raise exception 'Only the charity provides its documents.'; end if;
  if file_path_ is not null and split_part(file_path_, '/', 1) <> c::text then raise exception 'That file is not in your folder.'; end if;
  if iid is null then
    insert into charity_dd_items (charity_id, item, title, file_path, link, note, expires_on) values (c, item_, trim(title_), file_path_, coalesce(link_, ''), coalesce(note_, ''), expires_) returning * into r;
  else
    update charity_dd_items set item = item_, title = trim(title_), file_path = coalesce(file_path_, file_path), link = coalesce(link_, ''), note = coalesce(note_, ''),
      expires_on = expires_, reminded_soon_at = null, reminded_lapsed_at = null, status = 'provided', updated_at = now() where id = iid and charity_id = c returning * into r;
    if r.id is null then raise exception 'No such document.'; end if;
  end if;
  perform notify_giving_team(auth.uid(), 'document', (select name from charities where id = c) || ' provided a due diligence document', '/advisor/charities/' || c);
  return r.id;
end $$;
revoke execute on function save_dd_item(uuid, text, text, text, text, text, date) from public, anon;
grant execute on function save_dd_item(uuid, text, text, text, text, text, date) to authenticated;

create or replace function review_dd_item(iid uuid, status_ text, note_ text) returns void language plpgsql security definer set search_path = public as $$
declare r charity_dd_items;
begin
  if not giving_team() then raise exception 'The Giving team reviews documents.'; end if;
  if status_ not in ('provided', 'reviewed', 'questions') then raise exception 'Unexpected status.'; end if;
  update charity_dd_items set status = status_, review_note = coalesce(note_, ''), updated_at = now() where id = iid returning * into r;
  if r.id is null then raise exception 'No such document.'; end if;
  if status_ <> 'provided' then
    perform notify_charity(r.charity_id, auth.uid(), 'document',
      case when status_ = 'questions' then 'The Giving team has a question about a document' else 'The Giving team has reviewed a document' end, '/charity/documents');
  end if;
end $$;

-- Run daily: a reminder thirty days before a document lapses, and another on the day. Each once.
create function dd_expiry_reminders() returns int language plpgsql security definer set search_path = public as $$
declare d record; n int := 0;
begin
  for d in select i.*, c.name from charity_dd_items i join charities c on c.id = i.charity_id
            where i.expires_on is not null and i.expires_on <= current_date + 30 and i.reminded_soon_at is null and i.expires_on > current_date loop
    perform notify_charity(d.charity_id, null, 'due', 'A due diligence document lapses within thirty days', '/charity/documents');
    perform notify_giving_team(null, 'due', d.name || ': a due diligence document lapses within thirty days', '/advisor/charities/' || d.charity_id);
    update charity_dd_items set reminded_soon_at = now() where id = d.id; n := n + 1;
  end loop;
  for d in select i.*, c.name from charity_dd_items i join charities c on c.id = i.charity_id
            where i.expires_on is not null and i.expires_on <= current_date and i.reminded_lapsed_at is null loop
    perform notify_charity(d.charity_id, null, 'due', 'A due diligence document has lapsed', '/charity/documents');
    perform notify_giving_team(null, 'due', d.name || ': a due diligence document has lapsed', '/advisor/charities/' || d.charity_id);
    update charity_dd_items set reminded_lapsed_at = now(), reminded_soon_at = coalesce(reminded_soon_at, now()) where id = d.id; n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function dd_expiry_reminders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dd-expiry-reminders', '17 7 * * *', 'select public.dd_expiry_reminders()');
  end if;
end $$;

-- ------------------------------------------------------------------ messages with the Giving team

create table charity_messages (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references charities on delete cascade,
  author_id uuid references profiles on delete set null,
  from_charity boolean not null,
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index charity_messages_charity on charity_messages (charity_id, created_at);
alter table charity_messages enable row level security;
revoke all on charity_messages from anon, authenticated;

create function charity_thread(cid uuid) returns table (id uuid, body text, created_at timestamptz, author text, from_charity boolean, mine boolean)
language plpgsql stable security definer set search_path = public as $$
declare c uuid := coalesce(my_charity_id(), case when giving_team() then cid end);
begin
  if c is null then raise exception 'Messages are between the charity and the Giving team.'; end if;
  return query select m.id, m.body, m.created_at, name_of(m.author_id), m.from_charity, m.author_id = auth.uid()
    from charity_messages m where m.charity_id = c order by m.created_at;
end $$;
revoke execute on function charity_thread(uuid) from public, anon;
grant execute on function charity_thread(uuid) to authenticated;

create function post_charity_message(cid uuid, body_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare mine uuid := my_charity_id(); c uuid := coalesce(mine, case when giving_team() then cid end); r charity_messages;
begin
  if c is null then raise exception 'Messages are between the charity and the Giving team.'; end if;
  insert into charity_messages (charity_id, author_id, from_charity, body) values (c, auth.uid(), mine is not null, trim(body_)) returning * into r;
  if mine is not null then
    perform notify_giving_team(auth.uid(), 'message', 'New message from ' || (select name from charities where id = c), '/advisor/charities/' || c);
  else
    perform notify_charity(c, auth.uid(), 'message', 'New message from Entruvant', '/charity/messages');
  end if;
  return r.id;
end $$;
revoke execute on function post_charity_message(uuid, text) from public, anon;
grant execute on function post_charity_message(uuid, text) to authenticated;

-- Staff list: now with approval and whether the charity wrote last.
drop function staff_charities();
create function staff_charities() returns table (id uuid, name text, gifts int, families int, to_review int, approved boolean, awaiting_reply boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'For the team.'; end if;
  return query select c.id, c.name, (select count(*)::int from charity_gifts g where g.charity_id = c.id),
    (select count(distinct g.family_id)::int from charity_gifts g where g.charity_id = c.id),
    (select count(*)::int from charity_dd_items d where d.charity_id = c.id and d.status = 'provided'),
    c.approved_at is not null,
    coalesce((select m.from_charity from charity_messages m where m.charity_id = c.id order by m.created_at desc limit 1), false)
    from charities c order by c.name;
end $$;
revoke execute on function staff_charities() from public, anon;
grant execute on function staff_charities() to authenticated;
