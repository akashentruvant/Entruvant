-- Family usage: when each family member signs in, and which parts of the portal they open.
--
-- What is recorded: the person, their family, "signed in" or the name of a section
-- (Tasks, Academy, My answers...), and the time. Never what they typed, read or answered.
-- Who sees it: the family's advisor, and each person their own (families are told, on their
-- Security page, that we keep this). Kept for 12 months, then deleted.
-- Recorded only through log_usage(), which works out the family itself and accepts only the
-- sections listed below, at most once per person, section and 10 minutes.

create table usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  family_id uuid not null references families(id) on delete cascade,
  area text not null check (area in ('sign_in', 'home', 'tasks', 'academy', 'answers', 'areas', 'giving', 'documents', 'messages', 'security', 'updates', 'roadmap')),
  at timestamptz not null default now()
);
create index usage_events_family_at on usage_events (family_id, at desc);
create index usage_events_user_area_at on usage_events (user_id, area, at desc);

alter table usage_events enable row level security;
create policy two_step on usage_events as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));
create policy usage_read on usage_events for select using (is_advisor_of(family_id) or user_id = auth.uid());
-- Read-only to signed-in people: rows come only from log_usage(), and nobody edits or deletes them.
revoke all on usage_events from anon, authenticated;
grant select on usage_events to authenticated;
grant all on usage_events to service_role;

create function log_usage(a text) returns void language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if my_role() is distinct from 'family' then return; end if;   -- families only; staff and partners are not tracked
  fid := my_family_id();
  if fid is null then return; end if;
  if a not in ('sign_in', 'home', 'tasks', 'academy', 'answers', 'areas', 'giving', 'documents', 'messages', 'security', 'updates', 'roadmap') then return; end if;
  if a <> 'sign_in' and exists (select 1 from usage_events where user_id = auth.uid() and area = a and at > now() - interval '10 minutes') then return; end if;
  insert into usage_events (user_id, family_id, area) values (auth.uid(), fid, a);
end $$;
revoke all on function log_usage(text) from public;
grant execute on function log_usage(text) to authenticated;

-- Delete anything older than 12 months, nightly. Only where pg_cron exists (the hosted database).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('usage-retention', '17 3 * * *', $job$ delete from public.usage_events where at < now() - interval '12 months' $job$);
  end if;
end $$;

-- Your own portal use is part of "download my information".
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
    'my_portal_use', (select coalesce(jsonb_agg(jsonb_build_object('what', u.area, 'at', u.at) order by u.at), '[]') from usage_events u where u.user_id = uid),
    'access_log', (select coalesce(jsonb_agg(jsonb_build_object('who', e.actor_name, 'did', e.action, 'what', e.target, 'at', e.at) order by e.at), '[]') from audit_events e)
  ) into out;
  perform log_event(fid, 'exported_data');
  return out;
end $$;
