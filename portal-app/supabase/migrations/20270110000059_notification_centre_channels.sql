-- The notification centre (mark unread, clear and restore) and staff channels.
--
-- Notifications: each person can mark their own unread again, clear them out of the way and
-- bring them back. Clearing also marks read, so a cleared item is never emailed.
--
-- Channels: topic boards for the Entruvant team only (Announcements, General, Sales, Delivery,
-- Giving, and any the Ops lead adds). Families, partners and charities can never read or post.
--   * Anyone on the team posts and replies; a channel can be kept to Ops-only posts (Announcements).
--   * Authors edit and delete their own; the Ops lead can delete anything and pins posts.
--   * Each person can mute a channel. A new post notifies the rest of the team who have not muted it;
--     a reply notifies the post's author and everyone who replied before. A notification names the
--     channel only, never who wrote or what; emails say only that something is waiting.
-- The tables are closed: everything goes through the functions below.

-- ------------------------------------------------------------------ notifications

alter table notifications add column cleared_at timestamptz;

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('task', 'message', 'comment', 'document', 'community', 'due', 'request', 'academy', 'form', 'feedback', 'expense', 'finance', 'channel'));

create function mark_notifications_unread(ids bigint[]) returns void
language sql security definer set search_path = public as $$
  update notifications set read_at = null
  where user_id = auth.uid() and mfa_ok() and id = any(ids) and cleared_at is null
$$;

-- Clear some (ids) or all (null) of your own; on_ = false brings the given ones back (unread stays read).
create function clear_notifications(ids bigint[] default null, on_ boolean default true) returns void
language sql security definer set search_path = public as $$
  update notifications
     set cleared_at = case when on_ then now() end,
         read_at = case when on_ then coalesce(read_at, now()) else read_at end
   where user_id = auth.uid() and mfa_ok()
     and (case when on_ then (ids is null or id = any(ids)) and cleared_at is null
               else ids is not null and id = any(ids) and cleared_at is not null end)
$$;
revoke execute on function mark_notifications_unread(bigint[]), clear_notifications(bigint[], boolean) from public, anon;
grant execute on function mark_notifications_unread(bigint[]), clear_notifications(bigint[], boolean) to authenticated;

create or replace function export_my_notifications() returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'notifications', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'kind', kind, 'title', title, 'read', read_at is not null, 'cleared', cleared_at is not null) order by at)
                               from notifications where user_id = auth.uid()), '[]'::jsonb),
    'email_alerts', coalesce((select email from notification_settings where user_id = auth.uid()), true))
$$;

-- ------------------------------------------------------------------ channels

create table channels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  about text not null default '' check (length(about) <= 200),
  ops_only_posts boolean not null default false,
  position int not null default 0,
  archived boolean not null default false,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);

create table channel_posts (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels on delete cascade,
  author_id uuid references profiles on delete set null,
  title text not null default '' check (length(title) <= 120),
  body text not null check (length(btrim(body)) between 1 and 5000),
  pinned boolean not null default false,
  at timestamptz not null default now(),
  edited_at timestamptz
);
create index on channel_posts (channel_id, at desc);

create table channel_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references channel_posts on delete cascade,
  author_id uuid references profiles on delete set null,
  body text not null check (length(btrim(body)) between 1 and 2000),
  at timestamptz not null default now()
);
create index on channel_replies (post_id, at);

-- Per person: when they last read a channel, and whether they muted it.
create table channel_state (
  user_id uuid not null references profiles on delete cascade,
  channel_id uuid not null references channels on delete cascade,
  last_read_at timestamptz,
  muted boolean not null default false,
  primary key (user_id, channel_id)
);

alter table channels enable row level security;
alter table channel_posts enable row level security;
alter table channel_replies enable row level security;
alter table channel_state enable row level security;
revoke all on channels, channel_posts, channel_replies, channel_state from anon, authenticated;
grant all on channels, channel_posts, channel_replies, channel_state to service_role;

insert into channels (name, about, ops_only_posts, position) values
  ('announcements', 'News for the whole team. Only Operations posts here.', true, 0),
  ('general', 'Anything for everyone at Entruvant.', false, 1),
  ('sales', 'New conversations, introductions and what is coming in.', false, 2),
  ('delivery', 'The work with families: sessions, documents and what is next.', false, 3),
  ('giving', 'Charities, visits and the giving work.', false, 4);

-- Your channels, in order, with how many posts arrived since you last read each.
create function my_channels() returns jsonb language sql stable security definer set search_path = public as $$
  select case when not is_staff() then '[]'::jsonb else coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'about', c.about, 'opsOnly', c.ops_only_posts, 'archived', c.archived, 'position', c.position,
      'muted', coalesce(s.muted, false),
      'unread', (select count(*) from channel_posts p where p.channel_id = c.id and p.author_id is distinct from auth.uid()
                   and p.at > coalesce(s.last_read_at, '-infinity'::timestamptz)),
      'lastAt', (select max(p.at) from channel_posts p where p.channel_id = c.id)
    ) order by c.archived, c.position, c.name)
    from channels c left join channel_state s on s.channel_id = c.id and s.user_id = auth.uid()), '[]'::jsonb) end
$$;

-- One channel's posts, newest first (pinned on top), each with its replies.
create function channel_feed(ch uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only the Entruvant team can read channels'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'channelId', p.channel_id, 'authorId', p.author_id, 'authorName', name_of(p.author_id),
      'title', p.title, 'body', p.body, 'pinned', p.pinned, 'at', p.at, 'editedAt', p.edited_at,
      'replies', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'authorId', r.author_id, 'authorName', name_of(r.author_id), 'body', r.body, 'at', r.at) order by r.at)
                           from channel_replies r where r.post_id = p.id), '[]'::jsonb)
    ) order by p.pinned desc, p.at desc)
    from channel_posts p where p.channel_id = ch), '[]'::jsonb);
end $$;

create function channel_post(ch uuid, title_ text, body_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare c channels; pid uuid; u uuid;
begin
  if not is_staff() then raise exception 'Only the Entruvant team can post in channels'; end if;
  select * into c from channels where id = ch;
  if c.id is null or c.archived then raise exception 'That channel is closed'; end if;
  if c.ops_only_posts and not is_ops() then raise exception 'Only Operations posts in #%', c.name; end if;
  insert into channel_posts (channel_id, author_id, title, body) values (ch, auth.uid(), btrim(coalesce(title_, '')), btrim(body_)) returning id into pid;
  insert into channel_state (user_id, channel_id, last_read_at) values (auth.uid(), ch, now())
    on conflict (user_id, channel_id) do update set last_read_at = excluded.last_read_at;
  for u in select p.id from profiles p where p.role = 'advisor' and p.status = 'active'
             and not exists (select 1 from channel_state s where s.user_id = p.id and s.channel_id = ch and s.muted) loop
    perform notify(u, auth.uid(), 'channel', 'New post in #' || c.name, null, '/family', '/advisor/channels/' || c.name);
  end loop;
  return pid;
end $$;

create function channel_reply(post uuid, body_ text) returns uuid language plpgsql security definer set search_path = public as $$
declare p channel_posts; c channels; rid uuid; u uuid;
begin
  if not is_staff() then raise exception 'Only the Entruvant team can reply in channels'; end if;
  select * into p from channel_posts where id = post;
  select * into c from channels where id = p.channel_id;
  if p.id is null or c.archived then raise exception 'That post is not open for replies'; end if;
  insert into channel_replies (post_id, author_id, body) values (post, auth.uid(), btrim(body_)) returning id into rid;
  for u in select distinct x from (select p.author_id as x union select r.author_id from channel_replies r where r.post_id = post) a where x is not null loop
    perform notify(u, auth.uid(), 'channel', 'New reply in #' || c.name, null, '/family', '/advisor/channels/' || c.name);
  end loop;
  return rid;
end $$;

create function channel_edit_post(post uuid, title_ text, body_ text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only the Entruvant team can edit posts'; end if;
  update channel_posts set title = btrim(coalesce(title_, '')), body = btrim(body_), edited_at = now() where id = post and author_id = auth.uid();
  if not found then raise exception 'You can only edit your own posts'; end if;
end $$;

create function channel_delete(post uuid default null, reply uuid default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only the Entruvant team can delete posts'; end if;
  if post is not null then
    delete from channel_posts where id = post and (author_id = auth.uid() or is_ops());
  else
    delete from channel_replies where id = reply and (author_id = auth.uid() or is_ops());
  end if;
  if not found then raise exception 'You can only delete your own'; end if;
end $$;

create function channel_pin(post uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_ops() then raise exception 'Only Operations pins posts'; end if;
  update channel_posts set pinned = on_ where id = post;
end $$;

create function channel_seen(ch uuid, muted_ boolean default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only the Entruvant team has channels'; end if;
  insert into channel_state (user_id, channel_id, last_read_at, muted) values (auth.uid(), ch, now(), coalesce(muted_, false))
    on conflict (user_id, channel_id) do update
      set last_read_at = case when muted_ is null then now() else channel_state.last_read_at end,
          muted = coalesce(muted_, channel_state.muted);
end $$;

-- Ops: add or change a channel (id null adds), or archive it.
create function channel_save(ch uuid, name_ text, about_ text, ops_only boolean, archived_ boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if not is_ops() then raise exception 'Only Operations manages channels'; end if;
  if ch is null then
    insert into channels (name, about, ops_only_posts, position, created_by)
    values (lower(btrim(name_)), btrim(coalesce(about_, '')), coalesce(ops_only, false), (select coalesce(max(position), 0) + 1 from channels), auth.uid())
    returning id into cid;
  else
    update channels set name = lower(btrim(name_)), about = btrim(coalesce(about_, '')), ops_only_posts = coalesce(ops_only, false), archived = coalesce(archived_, false)
     where id = ch returning id into cid;
  end if;
  return cid;
end $$;

-- What you wrote in channels, for your own data export.
create function export_my_channel_posts() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'posts', coalesce((select jsonb_agg(jsonb_build_object('channel', c.name, 'at', p.at, 'title', p.title, 'body', p.body) order by p.at)
                       from channel_posts p join channels c on c.id = p.channel_id where p.author_id = auth.uid()), '[]'::jsonb),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('at', r.at, 'body', r.body) order by r.at)
                         from channel_replies r where r.author_id = auth.uid()), '[]'::jsonb))
$$;

revoke execute on function my_channels(), channel_feed(uuid), channel_post(uuid, text, text), channel_reply(uuid, text),
  channel_edit_post(uuid, text, text), channel_delete(uuid, uuid), channel_pin(uuid, boolean), channel_seen(uuid, boolean),
  channel_save(uuid, text, text, boolean, boolean), export_my_channel_posts() from public, anon;
grant execute on function my_channels(), channel_feed(uuid), channel_post(uuid, text, text), channel_reply(uuid, text),
  channel_edit_post(uuid, text, text), channel_delete(uuid, uuid), channel_pin(uuid, boolean), channel_seen(uuid, boolean),
  channel_save(uuid, text, text, boolean, boolean), export_my_channel_posts() to authenticated;
