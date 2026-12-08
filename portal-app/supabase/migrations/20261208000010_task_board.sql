-- B1 Tasks: a shared board and list with owners, due dates, priority, checklists, comments and
-- drag and drop (scoping document, Release 1). Built on the existing tasks table and its rules:
-- everyone in the family reads the family's tasks; advisors manage them; members work the tasks
-- that are theirs or the whole family's, and fully edit only tasks they created themselves.

create type task_status as enum ('todo', 'doing', 'done');
create type task_priority as enum ('low', 'normal', 'high');

alter table tasks
  add column status task_status not null default 'todo',
  add column priority task_priority not null default 'normal',
  add column notes text not null default '' check (length(notes) <= 4000),
  add column position double precision not null default extract(epoch from clock_timestamp()),
  add column created_at timestamptz not null default now(),
  add column done_at timestamptz;
update tasks set status = 'done', done_at = now() where done;
update tasks t set position = x.n from (select id, row_number() over (partition by family_id order by due nulls last, title) n from tasks) x where x.id = t.id;

-- 'done' (kept for everything already written against it) and 'status' always agree.
create function tasks_status_sync() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.done then new.status := 'done'; elsif new.status = 'done' then new.done := true; end if;
    new.done_at := case when new.done then now() end;
  else
    if new.status is distinct from old.status then new.done := new.status = 'done';
    elsif new.done is distinct from old.done then new.status := case when new.done then 'done' else 'todo' end;
    end if;
    new.done_at := case when not new.done then null when old.done then old.done_at else now() end;
  end if;
  return new;
end $$;
create trigger tasks_status_sync before insert or update on tasks for each row execute function tasks_status_sync();

-- Members may move and tick tasks, but rewrite only the ones they created.
create or replace function tasks_member_guard() returns trigger language plpgsql as $$
begin
  if my_role() = 'family'
     and (new.title, new.due, new.assignee_id, new.family_id, new.created_by, new.stage, new.template_key, new.priority, new.notes)
     is distinct from (old.title, old.due, old.assignee_id, old.family_id, old.created_by, old.stage, old.template_key, old.priority, old.notes)
     and old.created_by <> auth.uid() then
    raise exception 'Family members can only move or tick tasks they did not create.';
  end if;
  return new;
end $$;

-- Helpers for the checklist and comment rules. They read the task without its own rules, then check access.
create function task_family(tid uuid) returns uuid language sql stable security definer set search_path = public as
$$ select family_id from tasks where id = tid $$;
create function can_work_task(tid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from tasks t where t.id = tid and (is_advisor_of(t.family_id)
     or (is_member_of(t.family_id) and (t.assignee_id is null or t.assignee_id = auth.uid())))) $$;
create function created_task(tid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from tasks where id = tid and created_by = auth.uid()) $$;

create table task_items (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks on delete cascade,
  title text not null check (length(trim(title)) > 0 and length(title) <= 300),
  done boolean not null default false,
  position double precision not null default extract(epoch from clock_timestamp()),
  created_by uuid not null default auth.uid() references profiles,
  created_at timestamptz not null default now()
);
create index on task_items (task_id);
alter table task_items enable row level security;
grant select, insert, update, delete on task_items to authenticated;
grant all on task_items to service_role;

create policy items_read on task_items for select using (can_read_family(task_family(task_id)));
create policy items_insert on task_items for insert with check (
  created_by = auth.uid() and (is_advisor_of(task_family(task_id)) or created_task(task_id))
);
create policy items_update on task_items for update using (can_work_task(task_id)) with check (can_work_task(task_id));
create policy items_delete on task_items for delete using (is_advisor_of(task_family(task_id)) or created_by = auth.uid());
create policy two_step on task_items as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));

-- Members tick items; only the advisor or whoever wrote an item may reword or move it to another task.
create function task_items_guard() returns trigger language plpgsql as $$
begin
  if my_role() = 'family' and old.created_by <> auth.uid()
     and (new.title, new.task_id, new.created_by) is distinct from (old.title, old.task_id, old.created_by) then
    raise exception 'You can tick this item but not change it.';
  end if;
  if new.task_id is distinct from old.task_id or new.created_by is distinct from old.created_by then
    raise exception 'Checklist items stay on their task.';
  end if;
  return new;
end $$;
create trigger task_items_guard before update on task_items for each row execute function task_items_guard();

-- Comments: everyone who can see the task can read and add them. Nobody edits or deletes them.
create table task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks on delete cascade,
  author_id uuid not null default auth.uid() references profiles,
  body text not null check (length(trim(body)) > 0 and length(body) <= 4000),
  at timestamptz not null default now()
);
create index on task_comments (task_id);
alter table task_comments enable row level security;
grant select, insert on task_comments to authenticated;
grant all on task_comments to service_role;

create policy comments_read on task_comments for select using (can_read_family(task_family(task_id)));
create policy comments_insert on task_comments for insert with check (
  author_id = auth.uid() and my_role() in ('family', 'advisor') and can_read_family(task_family(task_id))
);
create policy two_step on task_comments as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));

-- Downloads include the board, checklists and comments.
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
    'academy', (select coalesce(jsonb_agg(jsonb_build_object('lesson', l.title, 'completed', lp.completed_at, 'response', lp.response, 'file', lp.file_name)), '[]') from lesson_progress lp join lessons l on l.id = lp.lesson_id where lp.user_id = uid),
    'access_log', (select coalesce(jsonb_agg(jsonb_build_object('who', e.actor_name, 'did', e.action, 'what', e.target, 'at', e.at) order by e.at), '[]') from audit_events e)
  ) into out;
  perform log_event(fid, 'exported_data');
  return out;
end $$;
