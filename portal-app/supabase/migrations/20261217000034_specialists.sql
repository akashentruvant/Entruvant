-- 0034: Specialists ("Trusted partners", D5). Firms Entruvant has met and checked, by area, each with what
-- families often ask them for. A family member asks for an introduction; the request goes to Ops (Akash),
-- not to the family's task board, which the whole family sees. Any commercial relationship Entruvant has
-- with a firm is shown before the request, and the member must say they have read it. Nothing from the
-- journey goes to the firm unless the member ticks that it may. Requests are seen by the member who asked,
-- their family's advisor and Ops; not by the rest of the family.

create table specialists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  area text not null check (area in ('technology', 'legal', 'tax', 'philanthropy', 'investment', 'family_office', 'governance', 'wellbeing', 'education', 'property', 'other')),
  summary text not null default '' check (length(summary) <= 600),
  asked_for text[] not null default '{}' check (cardinality(asked_for) <= 8),
  location text not null default '' check (length(location) <= 120),
  website text not null default '' check (website = '' or website ~ '^https://[^\s]+$'),
  commercial text not null default '' check (length(commercial) <= 400),
  checked_on date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table specialists enable row level security;
revoke all on specialists from anon, authenticated;

create table specialist_requests (
  id uuid primary key default gen_random_uuid(),
  specialist_id uuid not null references specialists on delete cascade,
  family_id uuid not null references families on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  need text not null check (length(trim(need)) between 1 and 1000),
  share_journey boolean not null default false,
  commercial_seen text not null default '',
  status text not null default 'requested' check (status in ('requested', 'introduced', 'declined', 'closed')),
  ops_note text not null default '' check (length(ops_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index specialist_requests_user on specialist_requests (user_id);
create index specialist_requests_family on specialist_requests (family_id);
alter table specialist_requests enable row level security;
revoke all on specialist_requests from anon, authenticated;

-- The directory: active firms for family members and staff; staff also see firms switched off.
create function specialist_directory() returns setof specialists language plpgsql stable security definer set search_path = public as $$
declare me profiles;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null or me.status <> 'active' or not mfa_ok() or me.role not in ('family', 'advisor') then return; end if;
  return query select * from specialists s where s.active or me.role = 'advisor' order by s.area, lower(s.name);
end $$;
revoke execute on function specialist_directory() from public, anon;
grant execute on function specialist_directory() to authenticated;

-- Ops adds or edits a firm.
create function save_specialist(sid uuid, name_ text, area_ text, summary_ text, asked_for_ text[], location_ text, website_ text,
  commercial_ text, checked_on_ date, active_ boolean) returns uuid language plpgsql security definer set search_path = public as $$
declare r specialists;
begin
  if not is_ops() then raise exception 'Only Operations edits the specialist list.'; end if;
  if sid is null then
    insert into specialists (name, area, summary, asked_for, location, website, commercial, checked_on, active)
    values (trim(name_), area_, coalesce(summary_, ''), coalesce(asked_for_, '{}'), coalesce(location_, ''), coalesce(website_, ''), coalesce(commercial_, ''), checked_on_, coalesce(active_, true))
    returning * into r;
  else
    update specialists set name = trim(name_), area = area_, summary = coalesce(summary_, ''), asked_for = coalesce(asked_for_, '{}'), location = coalesce(location_, ''),
      website = coalesce(website_, ''), commercial = coalesce(commercial_, ''), checked_on = checked_on_, active = coalesce(active_, true), updated_at = now()
     where id = sid returning * into r;
    if r.id is null then raise exception 'No such specialist.'; end if;
  end if;
  return r.id;
end $$;
revoke execute on function save_specialist(uuid, text, text, text, text[], text, text, text, date, boolean) from public, anon;
grant execute on function save_specialist(uuid, text, text, text, text[], text, text, text, date, boolean) to authenticated;

-- A family member asks for an introduction. If Entruvant has a commercial relationship with the firm,
-- the member must have seen exactly that wording (so a change to it after they read it is caught).
create function request_specialist(sid uuid, need_ text, share_journey_ boolean, commercial_seen_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare me profiles; s specialists; r specialist_requests; ops record; adv uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.role is distinct from 'family' or me.status <> 'active' or not mfa_ok() then raise exception 'Only family members ask for introductions.'; end if;
  select * into s from specialists where id = sid and active;
  if s.id is null then raise exception 'This specialist is not available.'; end if;
  if s.commercial <> '' and coalesce(commercial_seen_, '') <> s.commercial then raise exception 'Please read how Entruvant works with this firm first.'; end if;
  if exists (select 1 from specialist_requests where specialist_id = sid and user_id = me.id and status = 'requested') then
    raise exception 'You have already asked for this introduction. We will be in touch.';
  end if;
  insert into specialist_requests (specialist_id, family_id, user_id, need, share_journey, commercial_seen)
  values (sid, me.family_id, me.id, trim(need_), coalesce(share_journey_, false), s.commercial) returning * into r;
  for ops in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' loop
    perform notify(ops.id, me.id, 'request', me.name || ' asked for an introduction', me.family_id, '/family/specialists', '/advisor/specialists');
  end loop;
  select advisor_id into adv from families where id = me.family_id;
  if adv is not null and not exists (select 1 from profiles where id = adv and team_role = 'ops') then
    perform notify(adv, me.id, 'request', me.name || ' asked for an introduction', me.family_id, '/family/specialists', '/advisor/specialists');
  end if;
  return r.id;
end $$;
revoke execute on function request_specialist(uuid, text, boolean, text) from public, anon;
grant execute on function request_specialist(uuid, text, boolean, text) to authenticated;

-- Requests with the firm and person: the member sees their own; Ops every one; an advisor their families'.
create function specialist_requests_list() returns table (id uuid, specialist_id uuid, specialist_name text, area text, family_id uuid, family_name text,
  user_id uuid, user_name text, need text, share_journey boolean, commercial_seen text, status text, ops_note text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare me profiles;
begin
  select * into me from profiles p where p.id = auth.uid();
  if me.id is null or me.status <> 'active' or not mfa_ok() then return; end if;
  return query select r.id, r.specialist_id, s.name, s.area, r.family_id, f.name, r.user_id, p.name, r.need, r.share_journey, r.commercial_seen,
      r.status, r.ops_note, r.created_at, r.updated_at
    from specialist_requests r join specialists s on s.id = r.specialist_id join families f on f.id = r.family_id join profiles p on p.id = r.user_id
   where (me.role = 'family' and r.user_id = me.id)
      or (me.role = 'advisor' and (is_ops() or f.advisor_id = me.id))
   order by (r.status = 'requested') desc, r.updated_at desc;
end $$;
revoke execute on function specialist_requests_list() from public, anon;
grant execute on function specialist_requests_list() to authenticated;

create function set_specialist_request(req uuid, status_ text, note_ text) returns void language plpgsql security definer set search_path = public as $$
declare r specialist_requests;
begin
  if not is_ops() then raise exception 'Only Operations makes introductions.'; end if;
  if status_ not in ('requested', 'introduced', 'declined', 'closed') then raise exception 'Unexpected status.'; end if;
  update specialist_requests set status = status_, ops_note = coalesce(note_, ops_note), updated_at = now() where id = req returning * into r;
  if r.id is null then raise exception 'No such request.'; end if;
  if status_ in ('introduced', 'declined') then
    perform notify(r.user_id, auth.uid(), 'request', case status_ when 'introduced' then 'Your introduction has been made' else 'An update on your introduction' end,
      r.family_id, '/family/specialists', '/advisor/specialists');
  end if;
end $$;
revoke execute on function set_specialist_request(uuid, text, text) from public, anon;
grant execute on function set_specialist_request(uuid, text, text) to authenticated;
