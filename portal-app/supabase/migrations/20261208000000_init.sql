-- Entruvant portal: initial schema.
--
-- The privacy rules here are the same rules as src/data/mock.ts and are
-- checked by supabase/tests/policies.test.sql. Every table has row-level
-- security on; a client can only ever read or write what these policies allow.
-- Anything that must happen whatever the client does (audit entries, HubSpot
-- queue, stage tasks) is done by triggers or SECURITY DEFINER functions.

-- ---------------------------------------------------------------- types

create type user_role as enum ('family', 'advisor', 'partner', 'charity');
-- Declaration order is journey order: comparisons like stage <= 'blueprint' work.
create type journey_stage as enum ('snapshot', 'discovery', 'cornerstone', 'blueprint', 'academy', 'mantle', 'cadence');
create type doc_kind as enum ('snapshot', 'discovery', 'blueprint', 'agreement', 'submission', 'other');
create type doc_status as enum ('draft', 'published', 'submitted');
create type doc_audience as enum ('family', 'author');
create type lesson_kind as enum ('video', 'reading', 'assignment');
create type intro_status as enum ('received', 'contacted', 'joined', 'declined');
create type audit_action as enum ('signed_in', 'viewed_answers', 'viewed_document', 'uploaded_document', 'published_document', 'invited_member', 'changed_stage', 'submitted_assignment');

-- ---------------------------------------------------------------- tables

create table partners (id uuid primary key default gen_random_uuid(), name text not null);
create table charities (id uuid primary key default gen_random_uuid(), name text not null);

create table families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  advisor_id uuid not null,
  stage journey_stage not null default 'snapshot',
  partner_id uuid references partners,
  cohort_id uuid,
  created_at timestamptz not null default now()
);

-- One row per signed-in person, keyed to Supabase's auth.users.
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null unique,
  name text not null,
  role user_role not null,
  status text not null default 'invited' check (status in ('invited', 'active')),
  family_id uuid references families,
  partner_id uuid references partners,
  charity_id uuid references charities,
  relation text,
  check ((role = 'family') = (family_id is not null)),
  check ((role = 'partner') = (partner_id is not null)),
  check ((role = 'charity') = (charity_id is not null))
);
alter table families add foreign key (advisor_id) references profiles;

create table cohorts (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partners,
  name text not null,
  season text not null,
  seats int not null check (seats > 0),
  status text not null default 'registration' check (status in ('registration', 'running', 'closed'))
);
alter table families add foreign key (cohort_id) references cohorts;

create table answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles,
  family_id uuid not null references families,
  question_id text not null,
  text text not null default '',
  share_with_family boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, question_id)
);

create table ratings (
  user_id uuid not null references profiles,
  family_id uuid not null references families,
  area text not null,
  now_score int not null check (now_score between 1 and 10),
  hope_score int not null check (hope_score between 1 and 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, area)
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families,
  title text not null check (length(trim(title)) > 0),
  kind doc_kind not null,
  status doc_status not null,
  audience doc_audience not null default 'family',
  author_id uuid not null references profiles,
  body text not null default '',
  file_path text, -- object in the private 'documents' storage bucket
  file_name text,
  file_type text,
  file_size int check (file_size <= 25 * 1024 * 1024),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families,
  private_to uuid references profiles, -- null: family thread; set: that member's private thread with the advisor
  from_user_id uuid not null references profiles,
  body text not null check (length(trim(body)) > 0),
  at timestamptz not null default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families,
  assignee_id uuid references profiles, -- null: whole family
  title text not null check (length(trim(title)) > 0),
  due date,
  done boolean not null default false,
  created_by uuid not null references profiles,
  stage journey_stage,
  template_key text
);
create unique index tasks_template_once on tasks (family_id, template_key, coalesce(assignee_id, '00000000-0000-0000-0000-000000000000'))
  where template_key is not null;

create table stage_task_templates (
  key text primary key,
  stage journey_stage not null,
  title text not null,
  assign_to text not null check (assign_to in ('each', 'family')),
  due_days int
);

create table introductions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partners,
  family_name text not null,
  contact_name text not null,
  contact_email text not null check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  note text not null default '',
  cohort_id uuid references cohorts,
  status intro_status not null default 'received',
  created_at timestamptz not null default now()
);

create table invitations (
  code text primary key,
  user_id uuid not null references profiles,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create table courses (
  id uuid primary key default gen_random_uuid(),
  stage journey_stage not null,
  title text not null,
  summary text not null default ''
);

create table lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses on delete cascade,
  ord int not null,
  title text not null,
  kind lesson_kind not null,
  body text not null default '',
  video_url text,
  minutes int
);

create table lesson_progress (
  user_id uuid not null references profiles,
  family_id uuid not null references families,
  lesson_id uuid not null references lessons on delete cascade,
  completed_at timestamptz not null default now(),
  response text,
  file_path text,
  primary key (user_id, lesson_id)
);

-- Append-only. No client can insert, update or delete; only the functions below write here.
create table audit_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid not null references profiles,
  actor_name text not null,
  family_id uuid references families,
  action audit_action not null,
  target text,
  target_id uuid
);

create table outbox (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts int not null default 0,
  last_error text
);

-- ---------------------------------------------------------------- helpers
-- SECURITY DEFINER so policies can look up the caller without recursing into RLS.

create function me() returns profiles language sql stable security definer set search_path = public as
$$ select * from profiles where id = auth.uid() and status = 'active' $$;

create function my_role() returns user_role language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() and status = 'active' $$;

create function my_family_id() returns uuid language sql stable security definer set search_path = public as
$$ select family_id from profiles where id = auth.uid() and status = 'active' $$;

create function my_partner_id() returns uuid language sql stable security definer set search_path = public as
$$ select partner_id from profiles where id = auth.uid() and status = 'active' $$;

create function is_advisor_of(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from families f join profiles p on p.id = f.advisor_id
                  where f.id = fid and p.id = auth.uid() and p.role = 'advisor' and p.status = 'active') $$;

create function is_member_of(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select fid is not null and fid = my_family_id() $$;

create function can_read_family(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select is_member_of(fid) or is_advisor_of(fid) $$;

create function course_unlocked(cid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select case my_role()
     when 'advisor' then true
     when 'family' then exists (select 1 from courses c, families f where c.id = cid and f.id = my_family_id() and c.stage <= f.stage)
     else false end $$;

create function log_event(fid uuid, act audit_action, tgt text default null, tgt_id uuid default null)
returns void language sql security definer set search_path = public as
$$ insert into audit_events (actor_id, actor_name, family_id, action, target, target_id)
   select id, name, fid, act, tgt, tgt_id from profiles where id = auth.uid() $$;

-- ---------------------------------------------------------------- row-level security

alter table partners enable row level security;
alter table charities enable row level security;
alter table families enable row level security;
alter table profiles enable row level security;
alter table cohorts enable row level security;
alter table answers enable row level security;
alter table ratings enable row level security;
alter table documents enable row level security;
alter table messages enable row level security;
alter table tasks enable row level security;
alter table stage_task_templates enable row level security;
alter table introductions enable row level security;
alter table invitations enable row level security;
alter table courses enable row level security;
alter table lessons enable row level security;
alter table lesson_progress enable row level security;
alter table audit_events enable row level security;
alter table outbox enable row level security;

-- Profiles: yourself, people in your family, and (for advisors) the families you advise.
create policy profiles_read on profiles for select using (
  id = auth.uid()
  or (family_id is not null and can_read_family(family_id))
  or (role = 'advisor' and id = (select advisor_id from families where id = my_family_id()))
);

create policy families_read on families for select using (can_read_family(id));
create policy families_insert on families for insert with check (my_role() = 'advisor' and advisor_id = auth.uid());
create policy families_update on families for update using (is_advisor_of(id)) with check (is_advisor_of(id));

create policy partners_read on partners for select using (id = my_partner_id() or my_role() = 'advisor');
create policy charities_read on charities for select using (my_role() = 'advisor');
create policy cohorts_read on cohorts for select using (partner_id = my_partner_id() or my_role() = 'advisor');

-- Answers. Members: their own, plus what others chose to share.
-- Advisors have NO direct read: they go through advisor_answers(), which logs the read.
create policy answers_read on answers for select using (
  user_id = auth.uid() or (share_with_family and is_member_of(family_id))
);
create policy answers_write on answers for insert with check (user_id = auth.uid() and family_id = my_family_id());
create policy answers_update on answers for update using (user_id = auth.uid()) with check (user_id = auth.uid() and family_id = my_family_id());

create policy ratings_read on ratings for select using (user_id = auth.uid() or is_advisor_of(family_id));
create policy ratings_write on ratings for insert with check (user_id = auth.uid() and family_id = my_family_id());
create policy ratings_update on ratings for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Documents: advisor sees all for their families; members see published/shared ones and their own.
create policy documents_read on documents for select using (
  is_advisor_of(family_id)
  or (is_member_of(family_id) and (author_id = auth.uid() or (status <> 'draft' and audience = 'family')))
);
create policy documents_advisor_insert on documents for insert with check (
  is_advisor_of(family_id) and author_id = auth.uid() and status = 'draft'
);
create policy documents_member_insert on documents for insert with check (
  is_member_of(family_id) and author_id = auth.uid() and status = 'submitted' and kind = 'submission'
);
create policy documents_advisor_update on documents for update using (is_advisor_of(family_id) and status <> 'submitted')
  with check (is_advisor_of(family_id) and status <> 'submitted');

-- Messages: the family thread, plus your own private thread. Advisors read every thread in their families.
create policy messages_read on messages for select using (
  can_read_family(family_id) and (private_to is null or private_to = auth.uid() or is_advisor_of(family_id))
);
create policy messages_insert on messages for insert with check (
  from_user_id = auth.uid()
  and can_read_family(family_id)
  and (private_to is null or private_to = auth.uid() or is_advisor_of(family_id))
  and (private_to is null or exists (select 1 from profiles where id = private_to and family_id = messages.family_id))
);

-- Tasks: everyone in the family reads them. Advisors create any; members create their own.
create policy tasks_read on tasks for select using (can_read_family(family_id));
create policy tasks_advisor_insert on tasks for insert with check (is_advisor_of(family_id) and created_by = auth.uid());
create policy tasks_member_insert on tasks for insert with check (
  is_member_of(family_id) and created_by = auth.uid() and assignee_id = auth.uid() and template_key is null
);
create policy tasks_advisor_update on tasks for update using (is_advisor_of(family_id)) with check (is_advisor_of(family_id));
create policy tasks_member_update on tasks for update using (is_member_of(family_id) and (assignee_id is null or assignee_id = auth.uid()))
  with check (is_member_of(family_id) and (assignee_id is null or assignee_id = auth.uid()));

-- Members may only tick tasks, not rewrite them.
create function tasks_member_guard() returns trigger language plpgsql as $$
begin
  if my_role() = 'family' and (new.title, new.due, new.assignee_id, new.family_id, new.created_by, new.stage, new.template_key)
     is distinct from (old.title, old.due, old.assignee_id, old.family_id, old.created_by, old.stage, old.template_key)
     and old.created_by <> auth.uid() then
    raise exception 'Family members can only mark tasks done.';
  end if;
  return new;
end $$;
create trigger tasks_member_guard before update on tasks for each row execute function tasks_member_guard();

create policy templates_read on stage_task_templates for select using (my_role() = 'advisor');

create policy intros_partner_read on introductions for select using (partner_id = my_partner_id() or my_role() = 'advisor');
create policy intros_partner_insert on introductions for insert with check (
  partner_id = my_partner_id() and status = 'received'
  and (cohort_id is null or exists (select 1 from cohorts where id = cohort_id and partner_id = my_partner_id()))
);
create policy intros_advisor_update on introductions for update using (my_role() = 'advisor') with check (my_role() = 'advisor');

create policy invitations_read on invitations for select using (
  exists (select 1 from profiles p where p.id = user_id and is_advisor_of(p.family_id))
);

create policy courses_read on courses for select using (course_unlocked(id));
create policy courses_write on courses for all using (my_role() = 'advisor') with check (my_role() = 'advisor');
create policy lessons_read on lessons for select using (course_unlocked(course_id));
create policy lessons_write on lessons for all using (my_role() = 'advisor') with check (my_role() = 'advisor');

create policy progress_read on lesson_progress for select using (user_id = auth.uid() or is_advisor_of(family_id));
create policy progress_write on lesson_progress for insert with check (
  user_id = auth.uid() and family_id = my_family_id()
  and course_unlocked((select course_id from lessons where id = lesson_id))
);
create policy progress_update on lesson_progress for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Audit: advisors read their families' log; members read what Entruvant staff did with their family's information.
create policy audit_advisor_read on audit_events for select using (is_advisor_of(family_id));
create policy audit_member_read on audit_events for select using (
  is_member_of(family_id) and exists (select 1 from profiles p where p.id = actor_id and p.role = 'advisor')
);

create policy outbox_read on outbox for select using (my_role() = 'advisor');

-- Clients never change history.
revoke update, delete on audit_events from authenticated, anon;
revoke insert, update, delete on outbox from authenticated, anon;

-- ---------------------------------------------------------------- functions the app calls

-- The only way for an advisor to read answers. Every call is logged and visible to the family.
create function advisor_answers(fid uuid) returns setof answers language plpgsql security definer set search_path = public as $$
begin
  if not is_advisor_of(fid) then raise exception 'access denied'; end if;
  perform log_event(fid, 'viewed_answers');
  return query select * from answers where family_id = fid;
end $$;

-- Counts only; no content, not logged.
create function answer_counts(fid uuid) returns table (user_id uuid, answered bigint) language sql stable security definer set search_path = public as $$
  select a.user_id, count(*) from answers a
  where a.family_id = fid and length(trim(a.text)) > 0 and can_read_family(fid)
  group by a.user_id
$$;

create function record_document_view(doc uuid) returns void language plpgsql security definer set search_path = public as $$
declare d documents;
begin
  select * into d from documents where id = doc;
  if d.id is null or not (is_advisor_of(d.family_id) or (is_member_of(d.family_id) and (d.author_id = auth.uid() or (d.status <> 'draft' and d.audience = 'family')))) then
    raise exception 'access denied';
  end if;
  perform log_event(d.family_id, 'viewed_document', d.title, d.id);
end $$;

-- Partners: totals and stages, never content.
create function cohort_summaries() returns table (cohort_id uuid, name text, season text, seats int, status text, registered bigint, snapshots_complete bigint, in_discovery bigint)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.season, c.seats, c.status,
         count(f.id), count(f.id) filter (where f.stage > 'snapshot'), count(f.id) filter (where f.stage = 'discovery')
  from cohorts c left join families f on f.cohort_id = c.id
  where c.partner_id = my_partner_id()
  group by c.id
$$;

create function partner_families() returns table (family_name text, stage journey_stage, since timestamptz)
language sql stable security definer set search_path = public as $$
  select name, stage, created_at from families where partner_id = my_partner_id() and my_partner_id() is not null
$$;

-- Invitations are accepted by the server function that also sets the password (Phase 2).
create function lookup_invitation(c text) returns table (email text, name text) language sql stable security definer set search_path = public as $$
  select p.email, p.name from invitations i join profiles p on p.id = i.user_id where i.code = upper(trim(c)) and i.accepted_at is null
$$;
grant execute on function lookup_invitation(text) to anon;

-- ---------------------------------------------------------------- triggers

-- Default tasks for the family's current stage. Idempotent.
create function create_stage_tasks(fid uuid, only_user uuid default null) returns void language sql security definer set search_path = public as $$
  insert into tasks (family_id, assignee_id, title, due, created_by, stage, template_key)
  select f.id, m.id, t.title, case when t.due_days is null then null else current_date + t.due_days end, f.advisor_id, f.stage, t.key
  from families f
  join stage_task_templates t on t.stage = f.stage
  left join profiles m on t.assign_to = 'each' and m.family_id = f.id and m.role = 'family' and m.status = 'active'
                       and (only_user is null or m.id = only_user)
  where f.id = fid
    and (t.assign_to = 'family' and only_user is null or m.id is not null)
  on conflict do nothing
$$;

create function families_after_write() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform create_stage_tasks(new.id);
    insert into outbox (kind, payload) values ('family.created', jsonb_build_object('family', new.name, 'stage', new.stage));
  elsif new.stage is distinct from old.stage then
    perform create_stage_tasks(new.id);
    perform log_event(new.id, 'changed_stage', new.stage::text);
    insert into outbox (kind, payload) values ('family.stage_changed', jsonb_build_object('family', new.name, 'stage', new.stage));
  end if;
  return null;
end $$;
create trigger families_after_write after insert or update on families for each row execute function families_after_write();

create function documents_after_write() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.file_path is not null then
    perform log_event(new.family_id, 'uploaded_document', new.title, new.id);
  elsif tg_op = 'UPDATE' and new.status = 'published' and old.status = 'draft' then
    perform log_event(new.family_id, 'published_document', new.title, new.id);
  end if;
  return null;
end $$;
create trigger documents_after_write after insert or update on documents for each row execute function documents_after_write();

create function progress_after_write() returns trigger language plpgsql security definer set search_path = public as $$
declare l lessons;
begin
  select * into l from lessons where id = new.lesson_id;
  if l.kind = 'assignment' then perform log_event(new.family_id, 'submitted_assignment', l.title, l.id); end if;
  return null;
end $$;
create trigger progress_after_write after insert or update on lesson_progress for each row execute function progress_after_write();

create function intros_after_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into outbox (kind, payload) values ('introduction.received',
    jsonb_build_object('family', new.family_name, 'contact', new.contact_name, 'email', new.contact_email));
  return null;
end $$;
create trigger intros_after_insert after insert on introductions for each row execute function intros_after_insert();

-- ---------------------------------------------------------------- reference data

insert into stage_task_templates (key, stage, title, assign_to, due_days) values
  ('snap-questions', 'snapshot', 'Answer your fifteen questions', 'each', 14),
  ('snap-areas', 'snapshot', 'Rate your ten areas', 'each', 14),
  ('disc-read', 'discovery', 'Read your Legacy Snapshot', 'each', null),
  ('disc-book', 'discovery', 'Book your first Discovery conversation', 'family', 21),
  ('disc-docs', 'discovery', 'Upload anything your advisor asked for', 'family', null),
  ('corn-travel', 'cornerstone', 'Confirm travel and dietary needs', 'each', 30),
  ('corn-pre', 'cornerstone', 'Complete the pre-Cornerstone reading', 'each', null),
  ('blue-review', 'blueprint', 'Review the draft Blueprint', 'each', 14),
  ('blue-sign', 'blueprint', 'Agree the final Blueprint together', 'family', null),
  ('acad-start', 'academy', 'Start your first Academy course', 'each', null),
  ('mant-score', 'mantle', 'Complete your annual scorecard', 'each', 21),
  ('mant-date', 'mantle', 'Set a date for the Mantle review', 'family', null),
  ('cad-freq', 'cadence', 'Choose how often the family meets', 'family', null);
