-- Ratings and feedback: a family member rates what we deliver (a course, a published document, a stage of the journey)
-- or the portal itself, from 1 to 5 stars, with an optional comment. Anyone with an account can rate the portal.
-- One rating per person per thing: rating it again replaces the earlier one.
--
-- Who sees what:
--   the person: their own ratings, always.
--   the family's advisers: ratings from their families, with the person's name, so they can follow up.
--   Operations: everything, and handles it (in hand, closed, an internal note).
--   other members of the family, partners, charities: nothing of anyone else's.
-- Tables are closed; everything goes through the functions below.

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('task', 'message', 'comment', 'document', 'community', 'due', 'request', 'academy', 'form', 'feedback'));

create table feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  family_id uuid references families on delete cascade,
  kind text not null check (kind in ('course', 'document', 'stage', 'portal')),
  -- The course or document id, the stage name, or '' for the portal.
  target text not null default '' check (length(target) <= 80),
  -- What it was called when rated, so a later rename does not change what was said.
  target_title text not null default '' check (length(target_title) <= 200),
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (length(comment) <= 2000),
  status text not null default 'new' check (status in ('new', 'in_hand', 'closed')),
  note text not null default '' check (length(note) <= 2000),
  handled_by uuid references profiles on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, target)
);
create index on feedback (family_id, created_at desc);
create index on feedback (status, created_at desc);
alter table feedback enable row level security;
revoke all on feedback from anon, authenticated;

-- May the caller read (and handle) this feedback? Operations, or an adviser of the family it came from.
create function can_read_feedback(fam uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(is_ops() or (fam is not null and is_staff() and is_advisor_of(fam)), false)
$$;

-- Rate something. Families rate what belongs to them; anyone rates the portal.
create function give_rating(kind_ text, target_ text, rating_ int, comment_ text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me profiles; fam uuid; title_ text; id_ uuid; was feedback; o record;
begin
  select * into me from profiles where id = auth.uid() and status = 'active';
  if me.id is null then raise exception 'Not allowed'; end if;
  if rating_ is null or rating_ not between 1 and 5 then raise exception 'Choose from one to five stars'; end if;
  target_ := coalesce(target_, '');
  if kind_ = 'portal' then
    target_ := ''; title_ := 'The portal'; fam := case when me.role = 'family' then me.family_id end;
  elsif me.role <> 'family' or me.family_id is null then
    raise exception 'Only family members rate courses, documents and stages';
  elsif kind_ = 'course' then
    select title into title_ from courses where id::text = target_;
    if title_ is null then raise exception 'No such course'; end if;
    fam := me.family_id;
  elsif kind_ = 'document' then
    select d.title into title_ from documents d where d.id::text = target_ and d.family_id = me.family_id and d.status = 'published' and d.audience = 'family';
    if title_ is null then raise exception 'No such document'; end if;
    fam := me.family_id;
  elsif kind_ = 'stage' then
    if target_ not in (select unnest(enum_range(null::journey_stage))::text) then raise exception 'No such stage'; end if;
    title_ := initcap(target_); fam := me.family_id;
  else
    raise exception 'Unknown kind of feedback';
  end if;
  select * into was from feedback where user_id = me.id and kind = kind_ and target = target_;
  insert into feedback (user_id, family_id, kind, target, target_title, rating, comment)
  values (me.id, fam, kind_, target_, title_, rating_, left(trim(coalesce(comment_, '')), 2000))
  on conflict (user_id, kind, target) do update set rating = excluded.rating, comment = excluded.comment, target_title = excluded.target_title,
    updated_at = now(), status = case when feedback.rating <> excluded.rating or feedback.comment <> excluded.comment then 'new' else feedback.status end
  returning id into id_;
  -- Tell Operations that there is something to read. Never what it says or how many stars.
  if was.id is null or was.rating <> rating_ or was.comment <> left(trim(coalesce(comment_, '')), 2000) then
    for o in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' loop
      perform notify(o.id, me.id, 'feedback', 'New feedback to read', fam, '/family', '/advisor/feedback');
    end loop;
  end if;
  return id_;
end $$;

-- My own ratings, to show what I gave.
create function my_ratings() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'kind', f.kind, 'target', f.target, 'target_title', f.target_title, 'rating', f.rating, 'comment', f.comment,
    'created_at', f.created_at, 'updated_at', f.updated_at
  ) order by f.updated_at desc), '[]')
  from feedback f where f.user_id = auth.uid()
$$;

-- The team: everything they may read, newest first.
create function team_ratings() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'user_id', f.user_id, 'name', name_of(f.user_id), 'role', p.role, 'family_id', f.family_id, 'family_name', fa.name,
    'kind', f.kind, 'target', f.target, 'target_title', f.target_title, 'rating', f.rating, 'comment', f.comment,
    'status', f.status, 'note', f.note, 'handled_by_name', case when f.handled_by is null then null else name_of(f.handled_by) end,
    'handled_at', f.handled_at, 'created_at', f.created_at, 'updated_at', f.updated_at
  ) order by f.updated_at desc), '[]')
  from feedback f join profiles p on p.id = f.user_id left join families fa on fa.id = f.family_id
  where is_staff() and (is_ops() or can_read_feedback(f.family_id))
$$;

-- The team: mark in hand or closed, with an internal note the person never sees.
create function handle_feedback(fid uuid, status_ text, note_ text) returns void
language plpgsql security definer set search_path = public as $$
declare f feedback;
begin
  select * into f from feedback where id = fid;
  if f.id is null or not can_read_feedback(f.family_id) then raise exception 'Not allowed'; end if;
  if status_ not in ('new', 'in_hand', 'closed') then raise exception 'Unknown status'; end if;
  update feedback set status = status_, note = left(coalesce(note_, ''), 2000), handled_by = auth.uid(), handled_at = now() where id = fid;
end $$;

revoke execute on function can_read_feedback(uuid) from public, anon;
revoke execute on function give_rating(text, text, int, text), my_ratings(), team_ratings(), handle_feedback(uuid, text, text) from public, anon;
grant execute on function give_rating(text, text, int, text), my_ratings(), team_ratings(), handle_feedback(uuid, text, text) to authenticated;
