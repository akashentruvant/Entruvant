-- Team tasks: the Entruvant team can give each other tasks, and give tasks to families, from one form.
--
-- Who sees what:
--   visibility 'family' (as before): the family and its advisor see it.
--   visibility 'team': only the Entruvant team sees it. The family never does, even if it is about them.
--   A task with no family is always a team task ("prepare the CEF deck").
--   Staff see: every task of families they advise; every team task with no family; and any task
--   they are assigned or created. Being assigned a task about a family shows you that family's name
--   and stage, nothing else (no answers, messages, documents or other tasks).
--   Family members can be assigned only tasks the family can see.

alter table tasks alter column family_id drop not null;
alter table tasks add column visibility text not null default 'family' check (visibility in ('family', 'team'));
alter table tasks add constraint tasks_team_if_no_family check (family_id is not null or visibility = 'team');
create index on tasks (assignee_id);

create function is_staff() returns boolean language sql stable security definer set search_path = public as
$$ select mfa_ok() and exists (select 1 from profiles where id = auth.uid() and role = 'advisor' and status = 'active') $$;

-- Who may see / work one task. Read the task without its own rules, then check.
create or replace function can_see_task(tid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from tasks t where t.id = tid and (
     (t.family_id is not null and is_advisor_of(t.family_id))
     or (is_staff() and (t.family_id is null or t.assignee_id = auth.uid() or t.created_by = auth.uid()))
     or (t.visibility = 'family' and is_member_of(t.family_id)))) $$;
create or replace function can_work_task(tid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from tasks t where t.id = tid and (
     (t.family_id is not null and is_advisor_of(t.family_id))
     or (is_staff() and (t.family_id is null or t.assignee_id = auth.uid() or t.created_by = auth.uid()))
     or (t.visibility = 'family' and is_member_of(t.family_id) and (t.assignee_id is null or t.assignee_id = auth.uid())))) $$;
create or replace function created_task(tid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from tasks where id = tid and created_by = auth.uid()) $$;
-- Staff assigned a task about a family they do not advise may read that family's name and stage.
create function has_task_in(fid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select is_staff() and exists (select 1 from tasks where family_id = fid and (assignee_id = auth.uid() or created_by = auth.uid())) $$;

-- Tasks
drop policy tasks_read on tasks;
drop policy tasks_advisor_insert on tasks;
drop policy tasks_advisor_update on tasks;
drop policy tasks_member_update on tasks;
create policy tasks_read on tasks for select using (
  (family_id is not null and is_advisor_of(family_id))
  or (is_staff() and (family_id is null or assignee_id = auth.uid() or created_by = auth.uid()))
  or (visibility = 'family' and is_member_of(family_id))
);
create policy tasks_staff_insert on tasks for insert with check (
  created_by = auth.uid() and ((family_id is null and is_staff()) or (family_id is not null and is_advisor_of(family_id)))
);
create policy tasks_staff_update on tasks for update using (
  (family_id is not null and is_advisor_of(family_id))
  or (is_staff() and (family_id is null or assignee_id = auth.uid() or created_by = auth.uid()))
) with check (
  (family_id is not null and is_advisor_of(family_id))
  or (is_staff() and (family_id is null or assignee_id = auth.uid() or created_by = auth.uid()))
);
create policy tasks_member_update on tasks for update
  using (visibility = 'family' and is_member_of(family_id) and (assignee_id is null or assignee_id = auth.uid()))
  with check (visibility = 'family' and is_member_of(family_id));
-- (tasks_member_insert stays: members add their own tasks; visibility defaults to 'family'.)

-- Every task: the assignee must fit. Family-visible: a member of that family, or a staff member.
-- Team-only: a staff member. Families never see team tasks, so they cannot be assigned them.
create function tasks_assignee_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare r text; fam uuid;
begin
  if my_role() = 'family' and new.visibility <> 'family' then raise exception 'Families cannot make team-only tasks.'; end if;
  if new.assignee_id is null then return new; end if;
  select role, family_id into r, fam from profiles where id = new.assignee_id;
  if r = 'advisor' then return new; end if;
  if new.visibility = 'family' and r = 'family' and fam = new.family_id then return new; end if;
  raise exception 'That person cannot be given this task.';
end $$;
create trigger tasks_assignee_guard before insert or update of assignee_id, visibility, family_id on tasks
  for each row execute function tasks_assignee_guard();

-- Members may move and tick, but never change who sees a task.
create or replace function tasks_member_guard() returns trigger language plpgsql as $$
begin
  if my_role() = 'family' and old.created_by <> auth.uid()
     and (new.title, new.due, new.assignee_id, new.family_id, new.created_by, new.stage, new.template_key, new.priority, new.notes, new.visibility)
     is distinct from (old.title, old.due, old.assignee_id, old.family_id, old.created_by, old.stage, old.template_key, old.priority, old.notes, old.visibility)
  then
    raise exception 'Family members can only move or tick tasks they did not create.';
  end if;
  if my_role() = 'family' and (new.visibility, new.family_id) is distinct from (old.visibility, old.family_id) then
    raise exception 'Family members can only move or tick tasks they did not create.';
  end if;
  return new;
end $$;

-- Checklists and comments follow the task.
drop policy items_read on task_items;
drop policy items_insert on task_items;
drop policy items_delete on task_items;
create policy items_read on task_items for select using (can_see_task(task_id));
create policy items_insert on task_items for insert with check (
  created_by = auth.uid() and (can_work_task(task_id) and (my_role() = 'advisor' or created_task(task_id)))
);
create policy items_delete on task_items for delete using (
  (can_work_task(task_id) and my_role() = 'advisor') or (created_by = auth.uid() and can_see_task(task_id))
);
drop policy comments_read on task_comments;
drop policy comments_insert on task_comments;
create policy comments_read on task_comments for select using (can_see_task(task_id));
create policy comments_insert on task_comments for insert with check (
  author_id = auth.uid() and my_role() in ('family', 'advisor') and can_see_task(task_id)
);

-- Families: the name and stage of a family you hold a task about.
create policy families_read_task on families for select using (has_task_in(id));

-- The team can read each other's names, to assign tasks and show who holds one.
create policy profiles_read_team on profiles for select using (role = 'advisor' and is_staff());
