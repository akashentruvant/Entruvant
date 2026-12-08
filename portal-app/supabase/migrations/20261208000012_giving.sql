-- B2 Giving (scoping document, Release 1): Giving Strategy drafts with comments and approval,
-- a suggested split, and due diligence requests to Lawrence with progress stages.
--
-- Who sees what:
--   The family's advisor and its Giving advisor (Lawrence, by default) see the family's giving work.
--   The Giving advisor sees nothing else of the family: no answers, messages, documents or tasks.
--   Families see a strategy only once it is shared with them; drafts stay with Entruvant.
--   A due diligence request is seen by whoever asked, by Entruvant, and by the rest of the family
--   only if the requester chose to share it with them.
--   No money amounts are stored: the split is in percentages. Nothing here goes to HubSpot.

alter type audit_action add value if not exists 'shared_giving_strategy';
alter type audit_action add value if not exists 'requested_due_diligence';
alter type audit_action add value if not exists 'updated_due_diligence';

-- ---------------------------------------------------------------- the Giving advisor

alter table families add column giving_advisor_id uuid references profiles;

create function is_giving_advisor_of(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select mfa_ok() and exists (select 1 from families f join profiles p on p.id = f.giving_advisor_id
                  where f.id = fid and p.id = auth.uid() and p.role = 'advisor' and p.status = 'active') $$;
create function is_giving_staff_of(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select is_advisor_of(fid) or is_giving_advisor_of(fid) $$;

-- New families get the team's Giving lead unless the advisor chooses someone else.
create function families_default_giving() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.giving_advisor_id is null then
    new.giving_advisor_id := (select id from profiles where role = 'advisor' and team_role = 'giving' order by name limit 1);
  end if;
  return new;
end $$;
create trigger families_default_giving before insert on families for each row execute function families_default_giving();
update families set giving_advisor_id = (select id from profiles where role = 'advisor' and team_role = 'giving' order by name limit 1)
  where giving_advisor_id is null;

-- The Giving advisor may read the family's name and stage, and the names of its members (to show who reviewed).
create policy families_read_giving on families for select using (is_giving_advisor_of(id));
create policy profiles_read_giving on profiles for select using (family_id is not null and is_giving_advisor_of(family_id));
-- Families may read their Giving advisor's name, as they can their advisor's.
create policy profiles_read_my_giving_advisor on profiles for select using (
  role = 'advisor' and id = (select giving_advisor_id from families where id = my_family_id())
);

-- The family's advisor chooses the Giving advisor (any active staff member, or nobody).
create function families_giving_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.giving_advisor_id is distinct from old.giving_advisor_id and new.giving_advisor_id is not null
     and not exists (select 1 from profiles where id = new.giving_advisor_id and role = 'advisor') then
    raise exception 'The Giving advisor must be on the Entruvant team.';
  end if;
  return new;
end $$;
create trigger families_giving_guard before update on families for each row execute function families_giving_guard();

-- ---------------------------------------------------------------- Giving Strategy

create table giving_strategies (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  version int not null default 1,
  status text not null default 'draft' check (status in ('draft', 'shared', 'final')),
  title text not null default 'Giving Strategy' check (length(trim(title)) > 0),
  purpose text not null default '' check (length(purpose) <= 2000),
  principles text not null default '' check (length(principles) <= 4000), -- one per line: "Together: Big decisions are made as a family."
  created_by uuid not null default auth.uid() references profiles,
  created_at timestamptz not null default now(),
  shared_at timestamptz,
  finalised_at timestamptz,
  unique (family_id, version)
);

create table giving_areas (
  id uuid primary key default gen_random_uuid(),
  strategy_id uuid not null references giving_strategies on delete cascade,
  name text not null check (length(trim(name)) > 0 and length(name) <= 120),
  percent int not null default 0 check (percent between 0 and 100),
  description text not null default '' check (length(description) <= 2000),
  champions text not null default '' check (length(champions) <= 300),
  organisations text not null default '' check (length(organisations) <= 2000), -- one per line
  success text not null default '' check (length(success) <= 2000),             -- one per line
  next_step text not null default '' check (length(next_step) <= 1000),
  position int not null default 0
);
create index on giving_areas (strategy_id);

-- Each member's answer to a shared draft.
create table giving_reviews (
  strategy_id uuid not null references giving_strategies on delete cascade,
  user_id uuid not null default auth.uid() references profiles,
  decision text not null check (decision in ('agreed', 'changes')),
  at timestamptz not null default now(),
  primary key (strategy_id, user_id)
);

-- Comments on a shared draft. A comment can carry a suggested split: {"<area id>": percent, ...}.
create table giving_comments (
  id uuid primary key default gen_random_uuid(),
  strategy_id uuid not null references giving_strategies on delete cascade,
  author_id uuid not null default auth.uid() references profiles,
  body text not null check (length(trim(body)) > 0 and length(body) <= 4000),
  split jsonb,
  at timestamptz not null default now()
);
create index on giving_comments (strategy_id);

create function strategy_family(sid uuid) returns uuid language sql stable security definer set search_path = public as
$$ select family_id from giving_strategies where id = sid $$;
create function strategy_visible(sid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from giving_strategies s where s.id = sid
     and (is_giving_staff_of(s.family_id) or (s.status <> 'draft' and is_member_of(s.family_id)))) $$;
create function strategy_is_draft(sid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from giving_strategies where id = sid and status = 'draft') $$;

alter table giving_strategies enable row level security;
alter table giving_areas enable row level security;
alter table giving_reviews enable row level security;
alter table giving_comments enable row level security;
grant select, insert, update, delete on giving_strategies, giving_areas, giving_reviews to authenticated;
grant select, insert on giving_comments to authenticated;
grant all on giving_strategies, giving_areas, giving_reviews, giving_comments to service_role;

create policy strategies_read on giving_strategies for select using (
  is_giving_staff_of(family_id) or (status <> 'draft' and is_member_of(family_id))
);
-- Staff write drafts only. Sharing and finalising go through the functions below.
create policy strategies_insert on giving_strategies for insert with check (is_giving_staff_of(family_id) and status = 'draft' and created_by = auth.uid());
create policy strategies_update on giving_strategies for update using (is_giving_staff_of(family_id) and status = 'draft')
  with check (is_giving_staff_of(family_id) and status = 'draft');
create policy strategies_delete on giving_strategies for delete using (is_giving_staff_of(family_id) and status = 'draft');

create policy areas_read on giving_areas for select using (strategy_visible(strategy_id));
create policy areas_write on giving_areas for all using (is_giving_staff_of(strategy_family(strategy_id)) and strategy_is_draft(strategy_id))
  with check (is_giving_staff_of(strategy_family(strategy_id)) and strategy_is_draft(strategy_id));

create policy reviews_read on giving_reviews for select using (strategy_visible(strategy_id));
create policy reviews_write on giving_reviews for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and is_member_of(strategy_family(strategy_id)) and not strategy_is_draft(strategy_id)
              and exists (select 1 from giving_strategies where id = strategy_id and status = 'shared'));

create policy gcomments_read on giving_comments for select using (strategy_visible(strategy_id));
create policy gcomments_insert on giving_comments for insert with check (
  author_id = auth.uid() and strategy_visible(strategy_id) and my_role() in ('family', 'advisor')
);

-- Share a draft with the family: its split must add up to 100%.
create function share_giving_strategy(sid uuid) returns void language plpgsql security definer set search_path = public as $$
declare s giving_strategies; total int;
begin
  select * into s from giving_strategies where id = sid;
  if s.id is null or not is_giving_staff_of(s.family_id) then raise exception 'access denied'; end if;
  if s.status <> 'draft' then raise exception 'Only a draft can be shared.'; end if;
  select coalesce(sum(percent), 0) into total from giving_areas where strategy_id = sid;
  if not exists (select 1 from giving_areas where strategy_id = sid) then raise exception 'Add at least one focus area first.'; end if;
  if total <> 100 then raise exception 'The split adds up to % percent. It must add up to 100.', total; end if;
  update giving_strategies set status = 'shared', shared_at = now() where id = sid;
  perform log_event(s.family_id, 'shared_giving_strategy', s.title || ' (draft ' || s.version || ')', sid);
end $$;

-- Mark a shared strategy as the family's final strategy.
create function finalise_giving_strategy(sid uuid) returns void language plpgsql security definer set search_path = public as $$
declare s giving_strategies;
begin
  select * into s from giving_strategies where id = sid;
  if s.id is null or not is_giving_staff_of(s.family_id) then raise exception 'access denied'; end if;
  if s.status <> 'shared' then raise exception 'Only a shared draft can be made final.'; end if;
  update giving_strategies set status = 'final', finalised_at = now() where id = sid;
end $$;

-- Start the next draft from an earlier one, copying its focus areas.
create function new_giving_draft(sid uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare s giving_strategies; nid uuid;
begin
  select * into s from giving_strategies where id = sid;
  if s.id is null or not is_giving_staff_of(s.family_id) then raise exception 'access denied'; end if;
  if exists (select 1 from giving_strategies where family_id = s.family_id and status = 'draft') then
    raise exception 'This family already has a draft in progress.';
  end if;
  insert into giving_strategies (family_id, version, title, purpose, principles, created_by)
    values (s.family_id, (select max(version) + 1 from giving_strategies where family_id = s.family_id), s.title, s.purpose, s.principles, auth.uid())
    returning id into nid;
  insert into giving_areas (strategy_id, name, percent, description, champions, organisations, success, next_step, position)
    select nid, name, percent, description, champions, organisations, success, next_step, position from giving_areas where strategy_id = sid;
  return nid;
end $$;
revoke all on function share_giving_strategy(uuid), finalise_giving_strategy(uuid), new_giving_draft(uuid) from public, anon;
grant execute on function share_giving_strategy(uuid), finalise_giving_strategy(uuid), new_giving_draft(uuid) to authenticated;

-- ---------------------------------------------------------------- due diligence

create table dd_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  requested_by uuid not null default auth.uid() references profiles,
  organisation text not null check (length(trim(organisation)) > 0 and length(organisation) <= 200),
  location text not null default '' check (length(location) <= 120),
  website text not null default '' check (length(website) <= 300),
  considering text not null default '' check (length(considering) <= 120),
  areas text[] not null check (cardinality(areas) between 1 and 10),
  timing text not null default 'standard' check (timing in ('standard', 'priority')),
  share_with text not null default 'me' check (share_with in ('me', 'family')),
  note text not null default '' check (length(note) <= 4000),
  stage text not null default 'requested' check (stage in ('requested', 'scoping', 'research', 'site_visit', 'report_ready', 'withdrawn')),
  due date,
  findings jsonb not null default '[]',  -- [{"area": "...", "rating": "strong|questions|concerns", "note": "..."}]
  view text not null default '' check (length(view) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on dd_requests (family_id);
alter table dd_requests enable row level security;
grant select, insert, update on dd_requests to authenticated;
grant all on dd_requests to service_role;

create policy dd_read on dd_requests for select using (
  requested_by = auth.uid() or is_giving_staff_of(family_id) or (share_with = 'family' and is_member_of(family_id))
);
create policy dd_insert on dd_requests for insert with check (
  requested_by = auth.uid() and family_id = my_family_id() and stage = 'requested' and findings = '[]' and view = ''
);
create policy dd_update on dd_requests for update using (requested_by = auth.uid() or is_giving_staff_of(family_id))
  with check (requested_by = auth.uid() or is_giving_staff_of(family_id));

-- The requester may only withdraw (before research starts) or change who sees it. Staff run the stages.
create function dd_guard() returns trigger language plpgsql as $$
begin
  if new.family_id is distinct from old.family_id or new.requested_by is distinct from old.requested_by then
    raise exception 'A request stays with the person who made it.';
  end if;
  if not is_giving_staff_of(old.family_id) then
    if (new.organisation, new.location, new.website, new.considering, new.areas, new.timing, new.note, new.due, new.findings, new.view)
       is distinct from (old.organisation, old.location, old.website, old.considering, old.areas, old.timing, old.note, old.due, old.findings, old.view) then
      raise exception 'Ask Lawrence to change the request.';
    end if;
    if new.stage is distinct from old.stage and not (new.stage = 'withdrawn' and old.stage in ('requested', 'scoping')) then
      raise exception 'You can withdraw a request until research starts.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger dd_guard before update on dd_requests for each row execute function dd_guard();

create function dd_log() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform log_event(new.family_id, 'requested_due_diligence', new.organisation, new.id);
  elsif new.stage is distinct from old.stage then
    perform log_event(new.family_id, 'updated_due_diligence', new.organisation || ': ' || replace(new.stage, '_', ' '), new.id);
  end if;
  return null;
end $$;
create trigger dd_log after insert or update on dd_requests for each row execute function dd_log();

-- ---------------------------------------------------------------- two-step, as everywhere

create policy two_step on giving_strategies as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy two_step on giving_areas as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy two_step on giving_reviews as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy two_step on giving_comments as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy two_step on dd_requests as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));

-- ---------------------------------------------------------------- downloads include giving
create or replace function export_my_data() returns jsonb language plpgsql security invoker set search_path = public as $$
declare uid uuid := auth.uid(); fid uuid := my_family_id(); out jsonb;
begin
  if my_role() is null then raise exception 'access denied'; end if;
  select jsonb_build_object(
    'exported_at', now(),
    'about', 'Everything in the Entruvant portal that you can see, as of the time above. Files are listed by name; download them from the portal.',
    'me', (select jsonb_build_object('name', p.name, 'email', p.email, 'role', p.role, 'relation', p.relation) from profiles p where p.id = uid),
    'family', (select jsonb_build_object('name', f.name, 'stage', f.stage, 'since', f.created_at) from families f where f.id = fid),
    'family_members', (select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'relation', p.relation)), '[]') from profiles p where p.family_id = fid),
    'my_answers', (select coalesce(jsonb_agg(jsonb_build_object('question', a.question_id, 'answer', a.text, 'shared_with', a.shared_with, 'updated', a.updated_at) order by a.question_id), '[]') from answers a where a.user_id = uid),
    'answers_shared_with_me', (select coalesce(jsonb_agg(jsonb_build_object('from', p.name, 'question', a.question_id, 'answer', a.text) order by a.question_id), '[]') from answers a join profiles p on p.id = a.user_id where a.user_id <> uid),
    'my_ratings', (select coalesce(jsonb_agg(jsonb_build_object('area', r.area, 'today', r.now_score, 'in_a_year', r.hope_score, 'updated', r.updated_at)), '[]') from ratings r where r.user_id = uid),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('title', d.title, 'kind', d.kind, 'status', d.status, 'text', d.body, 'file', d.file_name, 'created', d.created_at) order by d.created_at), '[]') from documents d),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('from', p.name, 'private', m.private_to is not null, 'text', m.body, 'at', m.at) order by m.at), '[]') from messages m join profiles p on p.id = m.from_user_id),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('title', t.title, 'notes', t.notes, 'status', t.status, 'priority', t.priority, 'due', t.due, 'done', t.done,
       'checklist', (select coalesce(jsonb_agg(jsonb_build_object('item', i.title, 'done', i.done) order by i.position), '[]') from task_items i where i.task_id = t.id)) order by t.due nulls last), '[]') from tasks t),
    'task_comments', (select coalesce(jsonb_agg(jsonb_build_object('task', t.title, 'from', p.name, 'text', c.body, 'at', c.at) order by c.at), '[]')
       from task_comments c join tasks t on t.id = c.task_id join profiles p on p.id = c.author_id),
    'giving_strategies', (select coalesce(jsonb_agg(jsonb_build_object('title', g.title, 'draft', g.version, 'status', g.status, 'purpose', g.purpose, 'principles', g.principles,
       'split', (select coalesce(jsonb_agg(jsonb_build_object('area', a.name, 'percent', a.percent, 'description', a.description) order by a.position), '[]') from giving_areas a where a.strategy_id = g.id)) order by g.version), '[]') from giving_strategies g),
    'giving_comments', (select coalesce(jsonb_agg(jsonb_build_object('from', p.name, 'text', c.body, 'suggested_split', c.split, 'at', c.at) order by c.at), '[]') from giving_comments c join profiles p on p.id = c.author_id),
    'my_giving_reviews', (select coalesce(jsonb_agg(jsonb_build_object('decision', r.decision, 'at', r.at)), '[]') from giving_reviews r where r.user_id = uid),
    'due_diligence', (select coalesce(jsonb_agg(jsonb_build_object('organisation', d.organisation, 'stage', d.stage, 'areas', d.areas, 'shared_with', d.share_with, 'findings', d.findings, 'view', d.view, 'requested', d.created_at) order by d.created_at), '[]') from dd_requests d),
    'academy', (select coalesce(jsonb_agg(jsonb_build_object('lesson', l.title, 'completed', lp.completed_at, 'response', lp.response, 'file', lp.file_name)), '[]') from lesson_progress lp join lessons l on l.id = lp.lesson_id where lp.user_id = uid),
    'access_log', (select coalesce(jsonb_agg(jsonb_build_object('who', e.actor_name, 'did', e.action, 'what', e.target, 'at', e.at) order by e.at), '[]') from audit_events e)
  ) into out;
  perform log_event(fid, 'exported_data');
  return out;
end $$;
