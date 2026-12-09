-- 0033: travel preferences. When a family is asked for travel and dietary needs (for Cornerstone and
-- later gatherings), each person fills in one form. Every request goes to Ops, who books it.
-- Seen by the person who sent it and by Ops only: not the advisor, not the rest of the family.
-- Dietary and access needs are health information. Passport details are never collected here.

create table travel_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  trip text not null default 'Cornerstone' check (length(trim(trip)) between 1 and 120),
  details jsonb not null,
  status text not null default 'submitted' check (status in ('submitted', 'in_hand', 'booked', 'closed')),
  ops_note text not null default '' check (length(ops_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index travel_requests_user on travel_requests (user_id);
alter table travel_requests enable row level security;
revoke all on travel_requests from anon, authenticated;

-- Only the expected fields, each from its list or within its length. Anything else is refused.
create function travel_details_ok(d jsonb) returns jsonb language plpgsql immutable set search_path = public as $$
declare k text; v text; allowed text[] := array['from_city', 'airport', 'arrive', 'depart', 'cabin', 'seat', 'loyalty', 'transfer',
  'room', 'sharing', 'dietary', 'allergy', 'dietary_note', 'access', 'access_note', 'note'];
begin
  if jsonb_typeof(d) <> 'object' then raise exception 'Travel details are missing.'; end if;
  for k in select jsonb_object_keys(d) loop
    if not k = any (allowed) then raise exception 'Unexpected travel detail: %', k; end if;
  end loop;
  if length(coalesce(d ->> 'from_city', '')) not between 1 and 120 then raise exception 'Say where you are travelling from.'; end if;
  if length(coalesce(d ->> 'airport', '')) > 60 or length(coalesce(d ->> 'loyalty', '')) > 300 or length(coalesce(d ->> 'sharing', '')) > 200
     or length(coalesce(d ->> 'dietary_note', '')) > 500 or length(coalesce(d ->> 'access_note', '')) > 500 or length(coalesce(d ->> 'note', '')) > 1000 then
    raise exception 'One of the answers is too long.';
  end if;
  if (d ->> 'arrive') !~ '^\d{4}-\d{2}-\d{2}$' or (d ->> 'depart') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Give your arrival and departure dates.'; end if;
  if (d ->> 'depart')::date < (d ->> 'arrive')::date then raise exception 'Departure comes after arrival.'; end if;
  if coalesce(d ->> 'cabin', '') not in ('economy', 'premium', 'business', 'first', 'own') then raise exception 'Choose how you would like to fly.'; end if;
  if coalesce(d ->> 'seat', 'none') not in ('aisle', 'window', 'none') then raise exception 'Unexpected seat choice.'; end if;
  if coalesce(d ->> 'transfer', '') not in ('car', 'own', 'unsure') then raise exception 'Choose how you will get from the airport.'; end if;
  if coalesce(d ->> 'room', '') not in ('king', 'twin', 'suite', 'accessible') then raise exception 'Choose a room.'; end if;
  if coalesce(d ->> 'allergy', 'none') not in ('none', 'mild', 'severe', 'anaphylactic') then raise exception 'Unexpected allergy choice.'; end if;
  if coalesce(d ->> 'access', 'none') not in ('none', 'step_free', 'wheelchair', 'other') then raise exception 'Unexpected access choice.'; end if;
  if jsonb_typeof(coalesce(d -> 'dietary', '[]')) <> 'array' then raise exception 'Unexpected dietary answer.'; end if;
  for v in select jsonb_array_elements_text(coalesce(d -> 'dietary', '[]')) loop
    if v not in ('vegetarian', 'vegan', 'pescatarian', 'halal', 'kosher', 'gluten_free', 'dairy_free', 'nut_allergy', 'shellfish_allergy', 'other') then
      raise exception 'Unexpected dietary choice: %', v;
    end if;
  end loop;
  return d;
end $$;

-- A family member sends their preferences, or changes them until Ops has booked.
create function submit_travel(req uuid, trip_ text, details_ jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare me profiles; r travel_requests; ops record;
begin
  select * into me from profiles where id = auth.uid();
  if me.role is distinct from 'family' or me.status <> 'active' or not mfa_ok() then raise exception 'Only family members send travel preferences.'; end if;
  perform travel_details_ok(details_);
  if req is null then
    insert into travel_requests (family_id, user_id, trip, details) values (me.family_id, me.id, trim(coalesce(trip_, 'Cornerstone')), details_) returning * into r;
  else
    update travel_requests set details = details_, trip = trim(coalesce(trip_, trip)), status = 'submitted', updated_at = now()
     where id = req and user_id = me.id and status in ('submitted', 'in_hand') returning * into r;
    if r.id is null then raise exception 'This request has been booked. Message us to change it.'; end if;
  end if;
  for ops in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' loop
    perform notify(ops.id, me.id, 'request', me.name || (case when req is null then ' sent travel preferences: ' else ' changed travel preferences: ' end) || r.trip,
      me.family_id, '/family/travel', '/advisor/travel');
  end loop;
  return r.id;
end $$;
revoke execute on function submit_travel(uuid, text, jsonb) from public, anon;
grant execute on function submit_travel(uuid, text, jsonb) to authenticated;

create function my_travel() returns setof travel_requests language sql stable security definer set search_path = public as $$
  select * from travel_requests where user_id = auth.uid() and mfa_ok() order by created_at desc
$$;
revoke execute on function my_travel() from public, anon;
grant execute on function my_travel() to authenticated;

-- Ops: every request, with who and which family.
create function travel_requests_ops() returns table (id uuid, family_id uuid, family_name text, user_id uuid, user_name text, user_email text,
  trip text, details jsonb, status text, ops_note text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Travel requests go to Ops.'; end if;
  return query select t.id, t.family_id, f.name, t.user_id, p.name, p.email, t.trip, t.details, t.status, t.ops_note, t.created_at, t.updated_at
    from travel_requests t join profiles p on p.id = t.user_id join families f on f.id = t.family_id
    order by (t.status = 'submitted') desc, t.updated_at desc;
end $$;
revoke execute on function travel_requests_ops() from public, anon;
grant execute on function travel_requests_ops() to authenticated;

create function set_travel_status(req uuid, status_ text, note_ text) returns void language plpgsql security definer set search_path = public as $$
declare r travel_requests;
begin
  if not is_ops() then raise exception 'Travel requests go to Ops.'; end if;
  if status_ not in ('submitted', 'in_hand', 'booked', 'closed') then raise exception 'Unexpected status.'; end if;
  update travel_requests set status = status_, ops_note = coalesce(note_, ops_note), updated_at = now() where id = req returning * into r;
  if r.id is null then raise exception 'No such request.'; end if;
  if status_ in ('in_hand', 'booked') then
    perform notify(r.user_id, auth.uid(), 'request',
      case status_ when 'booked' then 'Your travel is booked: ' else 'We are arranging your travel: ' end || r.trip,
      r.family_id, '/family/travel', '/advisor/travel');
  end if;
end $$;
revoke execute on function set_travel_status(uuid, text, text) from public, anon;
grant execute on function set_travel_status(uuid, text, text) to authenticated;
