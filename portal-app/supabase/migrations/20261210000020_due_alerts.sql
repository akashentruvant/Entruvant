-- B1.8: alerts for due dates, and comments that reach everyone on the task.
-- Due dates: once a day, the day before a task is due and the day after it was due (if not done), a
-- notification goes to whoever the task is for. The ten-minute email (B6) then says only that something
-- is waiting, never what. Each alert goes once per due date; moving the date allows a fresh one.
-- Comments: now also reach the whole family on whole-family tasks, and the family's advisor when a
-- family member comments. Team-only tasks never notify a family.

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('task', 'message', 'comment', 'document', 'community', 'due'));

create table task_due_alerts (
  task_id uuid not null references tasks on delete cascade,
  kind text not null check (kind in ('soon', 'overdue')),
  due date not null,
  sent_at timestamptz not null default now(),
  primary key (task_id, kind, due)
);
alter table task_due_alerts enable row level security;
revoke all on task_due_alerts from anon, authenticated;

-- Who a task is for: its assignee; or, for a whole-family task, every active member of the family.
create function task_people(t tasks) returns setof uuid language sql stable security definer set search_path = public as $$
  select t.assignee_id where t.assignee_id is not null
  union
  select p.id from profiles p
  where t.assignee_id is null and t.visibility = 'family' and t.family_id is not null
    and p.family_id = t.family_id and p.role = 'family' and p.status = 'active'
$$;
revoke execute on function task_people(tasks) from public, anon, authenticated;

-- Run daily. Returns how many alerts it sent. "Today" is UTC.
create function run_due_alerts(today date default (now() at time zone 'utc')::date) returns int
language plpgsql security definer set search_path = public as $$
declare t tasks; u uuid; n int := 0; k text; ttl text;
begin
  for t in select * from tasks where not done and due in (today + 1, today - 1) loop
    k := case when t.due = today + 1 then 'soon' else 'overdue' end;
    insert into task_due_alerts (task_id, kind, due) values (t.id, k, t.due) on conflict do nothing;
    if not found then continue; end if;
    ttl := case when k = 'soon' then 'Due tomorrow: ' else 'Overdue since yesterday: ' end || t.title;
    for u in select * from task_people(t) loop
      perform notify(u, null, 'due', ttl, t.family_id, '/family/tasks', '/advisor/tasks');
      n := n + 1;
    end loop;
    -- Overdue: the person who set it (often the advisor) hears too.
    if k = 'overdue' and t.created_by is not null and t.created_by not in (select * from task_people(t)) then
      perform notify(t.created_by, null, 'due', ttl, t.family_id, '/family/tasks', '/advisor/tasks');
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function run_due_alerts(date) from public, anon, authenticated;

-- Comments: everyone on the task, the setter, and (when a family member writes) the family's advisor.
create or replace function notify_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare t tasks; who text := name_of(new.author_id); u uuid; ttl text; adv uuid; fam_writer boolean;
begin
  select * into t from tasks where id = new.task_id;
  ttl := who || ' commented on: ' || t.title;
  select role = 'family' into fam_writer from profiles where id = new.author_id;
  if t.family_id is not null and t.visibility = 'family' and coalesce(fam_writer, false) then
    select advisor_id into adv from families where id = t.family_id;
  end if;
  for u in
    select x from (select * from task_people(t) union select t.created_by union select adv) s(x)
    where x is not null and x <> new.author_id
  loop
    perform notify(u, new.author_id, 'comment', ttl, t.family_id, '/family/tasks', '/advisor/tasks');
  end loop;
  return new;
end $$;

-- Hosted database only: every morning at 07:41 UTC (before the UK day; Canada sees it first thing).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('due-alerts', '41 7 * * *', $job$ select public.run_due_alerts() $job$);
    perform cron.schedule('due-alerts-retention', '29 3 * * 0',
      $job$ delete from public.task_due_alerts where sent_at < now() - interval '180 days' $job$);
  end if;
end $$;
