-- B13: a task is emailed to the person given it only when whoever set it ticks "Tell them by email".
-- Every task still appears in the bell. Unticked, it is left out of the "things are waiting" email, so nobody is
-- emailed about a task unless the sender chose to. Ticked, it is emailed at the next run (every ten minutes),
-- without waiting for the hourly limit, and still says only that a task is waiting: never what, never who from.
-- Only the team can ask for the email, and someone who has switched emails off is never sent one.

alter table tasks add column email_assignee boolean not null default false;

alter table notifications add column email text not null default 'digest' check (email in ('digest', 'now', 'none'));
create index on notifications (at) where email = 'now' and emailed_at is null;

create or replace function notify_task() returns trigger language plpgsql security definer set search_path = public as $$
declare actor uuid := coalesce(auth.uid(), new.created_by); who text := name_of(actor); m record;
  mode text := case when new.email_assignee and is_staff() then 'now' else 'none' end;
begin
  if new.template_key is not null then return new; end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or old.assignee_id is distinct from new.assignee_id) then
    perform notify(new.assignee_id, actor, 'task', who || ' gave you a task: ' || new.title, new.family_id, '/family/tasks', '/advisor/tasks');
  elsif tg_op = 'INSERT' and new.assignee_id is null and new.family_id is not null and new.visibility = 'family' then
    for m in select id from profiles where family_id = new.family_id and role = 'family' and status = 'active' loop
      perform notify(m.id, actor, 'task', who || ' added a task for your family: ' || new.title, new.family_id, '/family/tasks', '/advisor/tasks');
    end loop;
  else
    return new;
  end if;
  -- The rows just written by this statement (same transaction time), still marked for the ordinary email.
  update notifications set email = mode, emailed_at = case when mode = 'none' then now() else null end
  where kind = 'task' and at = now() and emailed_at is null and email = 'digest';
  return new;
end $$;
