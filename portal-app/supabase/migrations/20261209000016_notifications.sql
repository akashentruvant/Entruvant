-- B6 Notifications: a bell in the portal, and an email that says only that something is waiting.
--
-- What creates a notification (written by the database itself, never by the browser):
--   * a task given to you (or, for a whole-family task an advisor creates, to every active member)
--   * a message in a thread you can read (family thread: the family and its advisor; private
--     thread: that member and the advisor), not your own
--   * a comment on a task you were given or created, not your own
--   * a document your advisor publishes to your family
-- Stage tasks the portal creates automatically do not notify: the family sees them on Home.
--
-- In the portal, a notification names the task or who wrote, because the reader can already see
-- that. Emails never carry any of it: they say "you have N new things in the portal", nothing more.
-- Each person can switch emails off on their Security page. Read notifications go after 90 days.

create table notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('task', 'message', 'comment', 'document')),
  title text not null,
  link text not null,
  family_id uuid references families on delete cascade,
  at timestamptz not null default now(),
  read_at timestamptz,
  emailed_at timestamptz
);
create index on notifications (user_id, at desc);
create index on notifications (at) where read_at is null and emailed_at is null;
alter table notifications enable row level security;
revoke all on notifications from authenticated, anon;
grant select on notifications to authenticated;
grant all on notifications to service_role;
create policy notifications_own on notifications for select using (user_id = auth.uid());
create policy two_step on notifications as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));

-- Email preference, one row per person who has changed it (no row: emails on).
create table notification_settings (
  user_id uuid primary key references profiles on delete cascade,
  email boolean not null default true,
  last_email_at timestamptz
);
alter table notification_settings enable row level security;
revoke all on notification_settings from authenticated, anon;
grant select on notification_settings to authenticated;
grant all on notification_settings to service_role;
create policy settings_own on notification_settings for select using (user_id = auth.uid());
create policy two_step on notification_settings as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()));

-- Mark your own as read: some (ids) or all (null).
create function mark_notifications_read(ids bigint[] default null) returns void
language sql security definer set search_path = public as $$
  update notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and mfa_ok() and (ids is null or id = any(ids))
$$;
create function set_email_alerts(on_ boolean) returns void
language sql security definer set search_path = public as $$
  insert into notification_settings (user_id, email) select auth.uid(), on_ where auth.uid() is not null and mfa_ok()
  on conflict (user_id) do update set email = excluded.email
$$;
revoke execute on function mark_notifications_read(bigint[]), set_email_alerts(boolean) from public, anon;
grant execute on function mark_notifications_read(bigint[]), set_email_alerts(boolean) to authenticated;

-- One notification to one active person, never to the person who caused it.
create function notify(uid uuid, actor uuid, k text, t text, fam uuid, family_link text, staff_link text) returns void
language plpgsql security definer set search_path = public as $$
declare r user_role;
begin
  if uid is null or uid = actor then return; end if;
  select role into r from profiles where id = uid and status = 'active';
  if r is null or r not in ('family', 'advisor') then return; end if;
  insert into notifications (user_id, kind, title, link, family_id)
  values (uid, k, left(t, 200), case when r = 'family' then family_link else staff_link end, fam);
end $$;
revoke execute on function notify(uuid, uuid, text, text, uuid, text, text) from public, anon, authenticated;

create function name_of(uid uuid) returns text language sql stable security definer set search_path = public as
$$ select coalesce((select name from profiles where id = uid), 'Entruvant') $$;
revoke execute on function name_of(uuid) from public, anon;

-- Tasks: given to someone, or a new whole-family task from the advisor.
create function notify_task() returns trigger language plpgsql security definer set search_path = public as $$
declare actor uuid := coalesce(auth.uid(), new.created_by); who text := name_of(actor); m record;
begin
  if new.template_key is not null then return new; end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or old.assignee_id is distinct from new.assignee_id) then
    perform notify(new.assignee_id, actor, 'task', who || ' gave you a task: ' || new.title, new.family_id, '/family/tasks', '/advisor/tasks');
  elsif tg_op = 'INSERT' and new.assignee_id is null and new.family_id is not null and new.visibility = 'family' then
    for m in select id from profiles where family_id = new.family_id and role = 'family' and status = 'active' loop
      perform notify(m.id, actor, 'task', who || ' added a task for your family: ' || new.title, new.family_id, '/family/tasks', '/advisor/tasks');
    end loop;
  end if;
  return new;
end $$;
create trigger notify_task after insert or update of assignee_id on tasks for each row execute function notify_task();

-- Messages: everyone who can read the thread, except the writer. Never the text.
create function notify_message() returns trigger language plpgsql security definer set search_path = public as $$
declare who text := name_of(new.from_user_id); adv uuid; m record;
  what text := case when new.private_to is null then 'New message in the family thread from ' else 'New private message from ' end;
  staff text := '/advisor/families/' || new.family_id || '?tab=messages';
begin
  select advisor_id into adv from families where id = new.family_id;
  perform notify(adv, new.from_user_id, 'message', what || who, new.family_id, '/family/messages', staff);
  for m in select id from profiles where family_id = new.family_id and role = 'family'
           and (new.private_to is null or id = new.private_to) loop
    perform notify(m.id, new.from_user_id, 'message', what || who, new.family_id, '/family/messages', staff);
  end loop;
  return new;
end $$;
create trigger notify_message after insert on messages for each row execute function notify_message();

-- Comments: the task's assignee and creator, except the writer.
create function notify_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare t record; who text := name_of(new.author_id);
begin
  select id, title, family_id, assignee_id, created_by into t from tasks where id = new.task_id;
  perform notify(t.assignee_id, new.author_id, 'comment', who || ' commented on: ' || t.title, t.family_id, '/family/tasks', '/advisor/tasks');
  if t.created_by is distinct from t.assignee_id then
    perform notify(t.created_by, new.author_id, 'comment', who || ' commented on: ' || t.title, t.family_id, '/family/tasks', '/advisor/tasks');
  end if;
  return new;
end $$;
create trigger notify_comment after insert on task_comments for each row execute function notify_comment();

-- Documents: published to the family by its advisor.
create function notify_document() returns trigger language plpgsql security definer set search_path = public as $$
declare m record;
begin
  if new.status = 'published' and new.audience = 'family' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    for m in select id from profiles where family_id = new.family_id and role = 'family' loop
      perform notify(m.id, new.author_id, 'document', name_of(new.author_id) || ' published a document: ' || new.title,
        new.family_id, '/family/documents', '/advisor/families/' || new.family_id || '?tab=documents');
    end loop;
  end if;
  return new;
end $$;
create trigger notify_document after insert or update of status on documents for each row execute function notify_document();

-- Downloads include your notifications and your email choice.
create or replace function export_my_notifications() returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'notifications', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'kind', kind, 'title', title, 'read', read_at is not null) order by at)
                               from notifications where user_id = auth.uid()), '[]'::jsonb),
    'email_alerts', coalesce((select email from notification_settings where user_id = auth.uid()), true))
$$;
grant execute on function export_my_notifications() to authenticated;

-- Hosted database only: every ten minutes, ask notify-email to send waiting emails; nightly, tidy up.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    perform cron.schedule('notify-email', '*/10 * * * *', $job$
      select net.http_post(
        url := 'https://cmyikhmuqnezwxblrxuo.supabase.co/functions/v1/notify-email',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret',
          (select decrypted_secret from vault.decrypted_secrets where name = 'hubspot_sync_secret')),
        body := '{}'::jsonb)
      where exists (select 1 from public.notifications where read_at is null and emailed_at is null
                    and at < now() - interval '10 minutes' and at > now() - interval '2 days')
    $job$);
    perform cron.schedule('notifications-retention', '23 3 * * *',
      $job$ delete from public.notifications where read_at < now() - interval '90 days' $job$);
  end if;
end $$;
