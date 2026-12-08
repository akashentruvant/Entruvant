-- Families own their data: each person can download everything they can see, and ask for
-- their information (or their family's) to be deleted. Deletion is carried out by Entruvant
-- (scripts/delete-member.mjs) after checking the request; the request itself is kept.

alter type audit_action add value if not exists 'exported_data';
alter type audit_action add value if not exists 'requested_deletion';

-- Runs as the caller, so every part is filtered by the same rules as the portal itself.
create function export_my_data() returns jsonb language plpgsql security invoker set search_path = public as $$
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
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('title', t.title, 'due', t.due, 'done', t.done) order by t.due nulls last), '[]') from tasks t),
    'academy', (select coalesce(jsonb_agg(jsonb_build_object('lesson', l.title, 'completed', lp.completed_at, 'response', lp.response, 'file', lp.file_name)), '[]') from lesson_progress lp join lessons l on l.id = lp.lesson_id where lp.user_id = uid),
    'access_log', (select coalesce(jsonb_agg(jsonb_build_object('who', e.actor_name, 'did', e.action, 'what', e.target, 'at', e.at) order by e.at), '[]') from audit_events e)
  ) into out;
  perform log_event(fid, 'exported_data');
  return out;
end $$;
grant execute on function export_my_data() to authenticated;

create table deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles on delete set null default auth.uid(),
  requester_name text not null,
  family_id uuid references families on delete set null,
  scope text not null check (scope in ('me', 'family')),
  note text not null default '',
  status text not null default 'open' check (status in ('open', 'done', 'withdrawn')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
alter table deletion_requests enable row level security;
grant select, insert, update on deletion_requests to authenticated;
grant all on deletion_requests to service_role;

create policy deletion_read on deletion_requests for select using (user_id = auth.uid() or is_advisor_of(family_id));
create policy deletion_insert on deletion_requests for insert with check (
  user_id = auth.uid() and my_role() is not null and family_id is not distinct from my_family_id() and status = 'open'
  and requester_name = (select name from profiles where id = auth.uid())
);
create policy deletion_update on deletion_requests for update using (is_advisor_of(family_id)) with check (is_advisor_of(family_id));
create policy two_step on deletion_requests as restrictive for all to authenticated
  using ((select mfa_ok())) with check ((select mfa_ok()));

create function deletion_after_insert() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform log_event(new.family_id, 'requested_deletion', new.scope);
  return null;
end $$;
create trigger deletion_after_insert after insert on deletion_requests for each row execute function deletion_after_insert();
