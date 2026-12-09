-- Calendar and gatherings.
-- Three kinds of event:
--   gathering  an outside gathering Entruvant attends and may invite families to (Windrider, The Gathering ...)
--   entruvant  hosted by Entruvant (Cornerstone, a private dinner, a Journey of Generosity retreat)
--   family     one family's own: a call, a meeting, a date they add themselves
-- The team keeps planning notes on each gathering (access, cost, who leads, the right offer, what to avoid).
-- Families NEVER see those notes: they read the calendar only through my_calendar(), which leaves them out.
-- A gathering or Entruvant event reaches families only once the team publishes it. Each family member
-- answers for themselves; families see how many Entruvant families are going, never which.

create table events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('gathering', 'entruvant', 'family')),
  title text not null check (char_length(title) between 2 and 120),
  starts date not null,
  ends date check (ends is null or ends >= starts),
  place text not null default '' check (char_length(place) <= 160),
  date_status text not null default 'confirmed' check (date_status in ('confirmed', 'estimate')),
  summary text not null default '' check (char_length(summary) <= 1000),   -- what families read
  reply_by date,
  family_id uuid references families on delete cascade,                    -- set for kind = 'family' only
  published boolean not null default false,
  -- team-only planning notes
  tier smallint check (tier between 1 and 3),
  room text check (room in ('relationship', 'open')),
  access text not null default '',
  cost text not null default '',
  lead text not null default '',
  notes text not null default '' check (char_length(notes) <= 4000),
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'family') = (family_id is not null))
);
create index events_starts on events (starts);
create index events_family on events (family_id);

create table event_replies (
  event_id uuid not null references events on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  family_id uuid not null references families on delete cascade,
  going boolean not null,
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

alter table events enable row level security;
alter table event_replies enable row level security;
revoke all on events, event_replies from anon, authenticated;

-- Can the signed-in family member see this event?
-- The Ops lead sees every family's own dates (for logistics); advisers see only their families'.
create function is_ops() returns boolean language sql stable security definer set search_path = public as
$$ select is_staff() and exists (select 1 from profiles where id = auth.uid() and team_role = 'ops' and status = 'active') $$;

-- May this team member manage the event? Shared events: any of the team. A family's own dates: its advisers, and Ops.
create function team_can(e events) returns boolean language sql stable security definer set search_path = public as
$$ select is_staff() and (e.kind <> 'family' or is_advisor_of(e.family_id) or is_ops()) $$;

create function event_visible(e events) returns boolean language sql stable security definer set search_path = public as $$
  select mfa_ok() and my_role() = 'family' and (
    (e.kind <> 'family' and e.published) or (e.kind = 'family' and e.family_id = my_family_id()))
$$;

-- A family member's calendar: published gatherings and Entruvant events, plus the family's own.
-- No planning notes. Replies from their own family by name; other families only as a count.
create function my_calendar() returns table (
  id uuid, kind text, title text, starts date, ends date, place text, date_status text, summary text, reply_by date,
  mine boolean, families_going bigint, replies jsonb)
language sql stable security definer set search_path = public as $$
  select e.id, e.kind, e.title, e.starts, e.ends, e.place, e.date_status, e.summary, e.reply_by,
    e.created_by = auth.uid(),
    (select count(distinct r.family_id) from event_replies r where r.event_id = e.id and r.going),
    coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'name', p.name, 'going', r.going) order by p.name)
      from event_replies r join profiles p on p.id = r.user_id where r.event_id = e.id and r.family_id = my_family_id()), '[]'::jsonb)
  from events e where event_visible(e)
  order by e.starts
$$;

-- Answer for yourself: going, not going, or take the answer back (null).
create function reply_event(eid uuid, going_ boolean) returns void language plpgsql security definer set search_path = public as $$
declare e events;
begin
  select * into e from events where id = eid;
  if e.id is null or not event_visible(e) then raise exception 'No such event.'; end if;
  if going_ is null then delete from event_replies where event_id = eid and user_id = auth.uid(); return; end if;
  insert into event_replies (event_id, user_id, family_id, going) values (eid, auth.uid(), my_family_id(), going_)
  on conflict (event_id, user_id) do update set going = excluded.going, updated_at = now();
end $$;

-- A family member adds a date of their own to the family calendar (the family and its advisor see it).
create function add_family_event(t text, s date, e_ date default null, pl text default '', note text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare nid uuid;
begin
  if my_role() is distinct from 'family' then raise exception 'Only family members add family dates here.'; end if;
  insert into events (kind, title, starts, ends, place, summary, family_id, published, created_by)
  values ('family', btrim(t), s, e_, coalesce(btrim(pl), ''), coalesce(btrim(note), ''), my_family_id(), true, auth.uid())
  returning id into nid;
  return nid;
end $$;

-- Remove: the team any event; a family member only a date they added themselves.
create function delete_event(eid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if is_staff() then
    delete from events e where e.id = eid and team_can(e);
    if not found then raise exception 'No such event, or not one you look after.'; end if;
    return;
  end if;
  delete from events where id = eid and kind = 'family' and created_by = auth.uid() and family_id = my_family_id();
  if not found then raise exception 'You can remove only dates you added.'; end if;
end $$;

-- The team's view: everything, with planning notes and reply counts. Family events only for families they look after.
create function team_events() returns table (
  id uuid, kind text, title text, starts date, ends date, place text, date_status text, summary text, reply_by date,
  family_id uuid, family_name text, published boolean, tier smallint, room text, access text, cost text, lead text, notes text,
  going bigint, not_going bigint)
language sql stable security definer set search_path = public as $$
  select e.id, e.kind, e.title, e.starts, e.ends, e.place, e.date_status, e.summary, e.reply_by,
    e.family_id, f.name, e.published, e.tier, e.room, e.access, e.cost, e.lead, e.notes,
    (select count(*) from event_replies r where r.event_id = e.id and r.going),
    (select count(*) from event_replies r where r.event_id = e.id and not r.going)
  from events e left join families f on f.id = e.family_id
  where team_can(e)
  order by e.starts
$$;

-- Who replied to an event, by family (team only).
create function event_reply_list(eid uuid) returns table (family_name text, name text, going boolean, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select f.name, p.name, r.going, r.updated_at from event_replies r
  join profiles p on p.id = r.user_id join families f on f.id = r.family_id join events e on e.id = r.event_id
  where team_can(e) and r.event_id = eid order by f.name, p.name
$$;

-- Create or edit (team). Family events need a family the advisor looks after.
create function save_event(eid uuid, x jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare k text := coalesce(x->>'kind', 'gathering'); fam uuid := nullif(x->>'family_id', '')::uuid; nid uuid;
begin
  if not is_staff() then raise exception 'Only the Entruvant team edits the calendar.'; end if;
  if k = 'family' and not (is_advisor_of(fam) or is_ops()) then raise exception 'Not a family you look after.'; end if;
  if k <> 'family' then fam := null; end if;
  if eid is null then
    insert into events (kind, title, starts, ends, place, date_status, summary, reply_by, family_id, published, tier, room, access, cost, lead, notes, created_by)
    values (k, btrim(x->>'title'), (x->>'starts')::date, nullif(x->>'ends', '')::date, coalesce(x->>'place', ''),
      coalesce(x->>'date_status', 'confirmed'), coalesce(x->>'summary', ''), nullif(x->>'reply_by', '')::date, fam,
      k = 'family', nullif(x->>'tier', '')::smallint, nullif(x->>'room', ''), coalesce(x->>'access', ''), coalesce(x->>'cost', ''),
      coalesce(x->>'lead', ''), coalesce(x->>'notes', ''), auth.uid())
    returning id into nid;
    return nid;
  end if;
  if not exists (select 1 from events e where e.id = eid and team_can(e)) then raise exception 'No such event, or not one you look after.'; end if;
  update events set kind = k, title = btrim(x->>'title'), starts = (x->>'starts')::date, ends = nullif(x->>'ends', '')::date,
    place = coalesce(x->>'place', ''), date_status = coalesce(x->>'date_status', 'confirmed'), summary = coalesce(x->>'summary', ''),
    reply_by = nullif(x->>'reply_by', '')::date, family_id = fam, tier = nullif(x->>'tier', '')::smallint, room = nullif(x->>'room', ''),
    access = coalesce(x->>'access', ''), cost = coalesce(x->>'cost', ''), lead = coalesce(x->>'lead', ''), notes = coalesce(x->>'notes', '')
  where id = eid;
  return eid;
end $$;

-- Publish to every family's calendar, or take it back (team). Family events are always visible to their family.
create function publish_event(eid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only the Entruvant team publishes events.'; end if;
  update events set published = on_ where id = eid and kind <> 'family';
  if not found then raise exception 'No such event, or it belongs to one family.'; end if;
end $$;

-- In "Download my data": your replies and the dates you added.
create function export_my_calendar() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'replies', coalesce((select jsonb_agg(jsonb_build_object('event', e.title, 'starts', e.starts, 'going', r.going)) from event_replies r join events e on e.id = r.event_id where r.user_id = auth.uid()), '[]'::jsonb),
    'added', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'starts', starts, 'place', place)) from events where created_by = auth.uid() and kind = 'family'), '[]'::jsonb))
$$;

revoke execute on function is_ops(), team_can(events), event_visible(events), my_calendar(), reply_event(uuid, boolean), add_family_event(text, date, date, text, text),
  delete_event(uuid), team_events(), event_reply_list(uuid), save_event(uuid, jsonb), publish_event(uuid, boolean), export_my_calendar() from public, anon;
grant execute on function my_calendar(), reply_event(uuid, boolean), add_family_event(text, date, date, text, text),
  delete_event(uuid), team_events(), event_reply_list(uuid), save_event(uuid, jsonb), publish_event(uuid, boolean), export_my_calendar() to authenticated;

-- The 2027 and 2028 gatherings from Lawrence's plan (11 November 2026). Unpublished: the team decides what families see.
insert into events (kind, title, starts, ends, place, date_status, tier, room, access, cost, lead, summary, notes) values
('gathering', 'Windrider Summit', '2027-01-24', '2027-01-29', 'Louisville, Colorado', 'confirmed', 1, 'relationship', 'Open registration until 30 Nov 2026', 'Admission not published; Marriott group rate. Budget $2,200 to $3,000 from Vancouver', 'Lawrence, with Heath for two to three days',
  'Faith and film alongside the Sundance Film Festival, now in Colorado. Students, filmmakers, faith leaders and patrons.',
  'A faith and culture community, not a wealth event: no pitching. Lead offer: next-generation preparation; Impact. Lawrence hosts a small coffee for five to eight patrons; consider funding a student scholarship. Avoid presenting programs. Success: three to five warm relationships and one Legacy Discovery by March 2027.'),
('gathering', 'United States Prayer Breakfast', '2027-02-03', null, 'US Capitol Complex, Washington, DC', 'confirmed', 3, 'relationship', 'Invitation through members of Congress', 'No public ticket', 'Lawrence', 'The congressional prayer breakfast.', 'Fellowship Foundation gathering expected the same week at the Washington Hilton (estimate). Three weeks before Redeeming Money: if budget forces a choice, choose Redeeming Money.'),
('gathering', 'Redeeming Money', '2027-02-23', '2027-02-25', 'Orlando World Center Marriott', 'confirmed', 2, 'open', 'Open', '$1,200 now, $1,375 at the door; about $2,550 all in', 'Heath, plus Bob if budget allows',
  'The Kingdom Advisors conference for Christian financial professionals.',
  'Open room: exhibiting and business development are normal. Lead offer: advisor referral channel; Academy licensing. Register by December 2026 at the $1,200 tier; request the sponsor prospectus; book ten advisor meetings in advance; one-page advisor referral brief. Avoid any suggestion that Entruvant manages assets. Success: five referral conversations; two advisors introduce a family by Q3 2027.'),
('gathering', 'National Prayer Breakfast Canada', '2027-03-23', '2027-03-24', 'Ottawa', 'estimate', 2, 'relationship', 'Registration and hosted tables; Leadership Dinner by invitation', '2026 hosted table seat CA$135', 'Lawrence', 'Canada''s national prayer breakfast.', 'Not announced; late March to May (2026 was 23 to 24 March). If it falls near CAGP (7 to 9 April, Toronto), combine them in one trip.'),
('gathering', 'CAGP National Conference', '2027-04-07', '2027-04-09', 'Hilton Toronto', 'confirmed', 2, 'open', 'Open; registration opens 23 Nov 2026', 'CA$1,350 members, CA$1,680 others', 'Heath (optional)', 'The Canadian Association of Gift Planners conference.', 'Open room for meeting advisors who refer families.'),
('gathering', 'US Celebration of Generosity', '2027-04-23', '2027-04-25', 'The Broadmoor, Colorado Springs', 'confirmed', 1, 'relationship', 'Online registration, usually by relational invitation', '$1,975 per seat plus hotel; $3,500 to $4,400 all in', 'Lawrence and Heath',
  'Generous Giving''s flagship weekend: a celebration of generosity with no appeal for funds.',
  'The purest relationship room on the calendar. Lead offer: Impact and ARK first, then Family Legacy. Attend every session; Lawrence books six to ten one-to-ones in the Saturday 3:30 to 5:30 free block. Nothing printed. Refunds (less $250) until 7 Feb 2027; guest names due 22 Feb 2027; donor-advised funds cannot pay. Success: thanks within a week; two Legacy Discoveries in 90 days.'),
('gathering', 'PCP Annual Conference', '2027-05-03', '2027-05-05', 'Colorado Springs', 'confirmed', 2, 'relationship', 'Members only', '$800 in 2026', 'Lawrence, if a member', 'Professionals in Christian Philanthropy.', 'Flight on 5 May connects to the BC Leadership Prayer Breakfast dinner on 6 May. Keep that week clear.'),
('gathering', '60th BC Leadership Prayer Breakfast', '2027-05-06', '2027-05-07', 'Hyatt Regency Vancouver', 'estimate', 1, 'open', 'Open ticketing; tables', 'About CA$850 per breakfast table of ten, plus dinner tickets', 'Lawrence, Heath and Bob',
  'Thursday dinner and Friday breakfast with about 1,000 business, political and nonprofit leaders. The 60th edition.',
  'Hosting a table is normal; pitching from it is not. Lead offer: Business Legacy, business-first route. Ask Tom Cooper (City in Focus Foundation) in January 2027 about a table, dinner pricing and 60th edition sponsorship. Fill seven or eight seats with business owners and advisors. Avoid speaking about Entruvant at the table. Success: coffees within two weeks; three follow-ups and one Legacy Discovery.'),
('gathering', 'Abide Gathering', '2027-07-11', '2027-07-14', 'The Henry Hotel, Dearborn, Michigan', 'confirmed', 2, 'relationship', 'Invitation only; registration opens Jan 2027', 'About $1,000', 'Lawrence, if invited', 'A private gathering of givers.', 'No offer at all at Abide. No solicitation is among its guidelines.'),
('gathering', 'CEF Global Event', '2027-07-15', null, 'Not announced', 'estimate', 2, 'relationship', 'Members only', 'Not published', 'Lawrence, if sponsored', 'The Christian Economic Forum''s global event.', 'Only through a member sponsor. 2026 was 19 to 22 July.'),
('gathering', 'The Gathering', '2027-09-16', '2027-09-19', 'Fairmont Millennium Park, Chicago', 'confirmed', 1, 'relationship', 'Invitation only; giving criteria; registration opens Apr 2027', '2026: $2,999 per adult, $1,199 per GenNext student, plus hotel', 'Lawrence',
  'A peer community of Christian givers, founded in 1985, with GenNext programming for ages 3 to 18.',
  'The highest-value room on the calendar; near zero tolerance for solicitation. Attendees must give more than $200,000 a year: a second team member only if eligible. Confirm invitation by March 2027. Lead offer: Family Legacy and next-generation preparation. One hosted dinner for six to eight on preparing the next generation, no presentation. Success: two to three Legacy Discoveries and one paid Discovery within six months.'),
('gathering', 'Canadian Celebration of Generosity', '2027-10-15', '2027-10-17', 'Possibly Western Canada', 'estimate', 1, 'relationship', 'Relational invitation', 'About CA$1,000 plus hotel; CA$2,000 to CA$2,800 all in', 'Lawrence, Heath and Bob',
  'Generous Giving''s Canadian weekend: the same no-appeal spirit as the US Celebration.',
  'The highest-fit event for the home market. Ask Generous Giving for the 2027 date and city in H1 2027. Lead offer: Impact and ARK first, then Family and Business Legacy. Facilitate only if invited; seed a hosted JOG for 2028. Success: three Legacy Discoveries in 90 days.'),
('gathering', 'Praxis Asia Pacific Gathering', '2027-11-10', null, 'Singapore', 'estimate', 3, 'relationship', 'Invitation only', 'Not published', 'Lawrence or Akash', 'If repeated after its first edition in November 2026.', ''),
('gathering', 'Windrider Summit 2028', '2028-01-23', '2028-01-28', 'Boulder area, Colorado', 'estimate', 1, 'relationship', 'Registration expected Sept to Nov 2027', '', 'Lawrence', 'Faith and film alongside the Sundance Film Festival.', ''),
('gathering', 'Asia Calling', '2028-03-15', null, 'Taipei, Seoul, Malaysia or Indonesia', 'estimate', 1, 'relationship', 'Invitation only and private', '', 'Lawrence and Akash', 'A community of Christian philanthropists across generations: about 125 families.', 'Confirm organising body, city, dates and cost by September 2027. Akash can join from London at lower cost.'),
('gathering', 'US Celebration of Generosity 2028', '2028-04-21', '2028-04-23', 'Colorado Springs', 'estimate', 1, 'relationship', '', '', 'Lawrence and Heath', 'Generous Giving''s flagship weekend.', '21 to 23 or 28 to 30 April.'),
('gathering', '61st BC Leadership Prayer Breakfast', '2028-05-04', '2028-05-05', 'Vancouver', 'estimate', 1, 'open', '', '', 'Lawrence, Heath and Bob', 'Dinner and breakfast with Vancouver''s business and civic leaders.', '4 to 5 or 11 to 12 May.'),
('entruvant', 'Journey of Generosity retreat', '2028-05-20', null, 'To be confirmed', 'estimate', 1, 'relationship', 'Hosted by Lawrence', '', 'Lawrence', 'A small retreat on generosity, hosted by Entruvant.', 'Plan for Q2 2028, seeded at the 2027 Canadian Celebration.'),
('gathering', 'The Gathering 2028', '2028-09-14', '2028-09-17', 'To be confirmed', 'estimate', 1, 'relationship', 'Invitation only', '', 'Lawrence', 'A peer community of Christian givers, with GenNext programming.', '14 to 17 or 21 to 24 September.'),
('gathering', 'Canadian Celebration of Generosity 2028', '2028-10-13', '2028-10-15', 'To be confirmed', 'estimate', 1, 'relationship', '', '', 'Lawrence, Heath and Bob', 'Generous Giving''s Canadian weekend.', '13 to 15 or 20 to 22 October.');
