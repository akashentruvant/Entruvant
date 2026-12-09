-- D3 Community: conversations between Entruvant families, moderated by the Entruvant team.
--
-- The rules, enforced here rather than in the browser:
--   * The community is CLOSED to families until the Ops lead opens it (app_settings
--     'community_open'). Staff can always use it, to prepare it and to moderate.
--   * Every family post and reply to the whole community is HELD until a member of staff approves
--     it. Until then only its author and staff see it. Staff posts go straight up.
--   * A family can also post to "our family only": seen by that family and its advisor, not held.
--   * Anyone who can see a post can report it. A reported post goes back to held at once, until
--     staff look at it again.
--   * A family can post anonymously: other families see "A member of the community"; staff
--     always see who wrote it.
--   * Families never see another family's name, members or anything else through the community.
--   * Reading and writing go through the functions below. Nobody has rights on the tables.

create table app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles on delete set null
);
alter table app_settings enable row level security;
revoke all on app_settings from authenticated, anon;
grant all on app_settings to service_role;
insert into app_settings (key, value) values ('community_open', 'false');

create function community_open() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select value = 'true'::jsonb from app_settings where key = 'community_open'), false) $$;
grant execute on function community_open() to authenticated;

create function admin_set_community_open(on_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only the Ops lead can do this.'; end if;
  update app_settings set value = to_jsonb(on_), updated_at = now(), updated_by = auth.uid() where key = 'community_open';
  insert into admin_log (actor_id, action, target) values (auth.uid(), case when on_ then 'opened' else 'closed' end, 'the community');
end $$;
revoke execute on function admin_set_community_open(boolean) from public, anon;
grant execute on function admin_set_community_open(boolean) to authenticated;

create table community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles on delete cascade,
  family_id uuid references families on delete cascade,
  topic text not null check (topic in ('general', 'faith', 'family', 'giving', 'business', 'next_generation')),
  audience text not null check (audience in ('community', 'family')),
  anonymous boolean not null default false,
  title text not null check (length(trim(title)) between 1 and 140),
  body text not null check (length(trim(body)) between 1 and 4000),
  status text not null check (status in ('held', 'approved', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references profiles on delete set null,
  reviewed_at timestamptz,
  review_note text
);
create table community_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references community_posts on delete cascade,
  author_id uuid not null references profiles on delete cascade,
  family_id uuid references families on delete cascade,
  anonymous boolean not null default false,
  body text not null check (length(trim(body)) between 1 and 4000),
  status text not null check (status in ('held', 'approved', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references profiles on delete set null,
  reviewed_at timestamptz,
  review_note text
);
create table community_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references community_posts on delete cascade,
  reply_id uuid references community_replies on delete cascade,
  reporter_id uuid not null references profiles on delete cascade,
  reason text not null check (length(trim(reason)) between 1 and 1000),
  at timestamptz not null default now(),
  resolved_at timestamptz,
  check ((post_id is null) <> (reply_id is null))
);
create index on community_posts (status, created_at desc);
create index on community_replies (post_id, created_at);
do $$ declare t text; begin
  foreach t in array array['community_posts', 'community_replies', 'community_reports'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from authenticated, anon', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;

-- Who may take part at all, right now.
create function community_member() returns boolean language sql stable security definer set search_path = public as
$$ select is_staff() or (my_role() = 'family' and mfa_ok() and community_open()) $$;

-- May the caller see this post?
create function community_sees(p community_posts) returns boolean language sql stable security definer set search_path = public as
$$ select community_member() and (
     p.author_id = auth.uid() and p.status <> 'withdrawn'
     or (is_staff() and (p.audience = 'community' or is_advisor_of(p.family_id)))
     or (p.status = 'approved' and (p.audience = 'community' or (p.audience = 'family' and is_member_of(p.family_id))))) $$;

-- The name others see. Staff see the truth; families see a first name and surname, or nothing.
create function community_label(author uuid, anon boolean) returns text language sql stable security definer set search_path = public as
$$ select case
     when (select role from profiles where id = author) = 'advisor' then (select name from profiles where id = author) || ', Entruvant'
     when anon and not is_staff() and author <> auth.uid() then 'A member of the community'
     when anon then (select name from profiles where id = author) || ' (posted anonymously)'
     else (select name from profiles where id = author) end $$;

create function community_feed() returns table (
  id uuid, topic text, audience text, title text, body text, status text, created_at timestamptz,
  author text, mine boolean, replies int, family_name text, review_note text)
language sql stable security definer set search_path = public as $$
  select p.id, p.topic, p.audience, p.title, p.body, p.status, p.created_at, community_label(p.author_id, p.anonymous),
    p.author_id = auth.uid(),
    (select count(*)::int from community_replies r where r.post_id = p.id and r.status = 'approved'),
    case when is_staff() then (select name from families f where f.id = p.family_id) end,
    case when p.author_id = auth.uid() or is_staff() then p.review_note end
  from community_posts p
  where community_sees(p) and (p.status <> 'withdrawn')
  order by p.created_at desc
  limit 300
$$;

create function community_replies_of(pid uuid) returns table (id uuid, body text, status text, created_at timestamptz, author text, mine boolean, review_note text)
language sql stable security definer set search_path = public as $$
  select r.id, r.body, r.status, r.created_at, community_label(r.author_id, r.anonymous), r.author_id = auth.uid(),
    case when r.author_id = auth.uid() or is_staff() then r.review_note end
  from community_replies r join community_posts p on p.id = r.post_id
  where community_sees(p) and r.status <> 'withdrawn'
    and (r.status = 'approved' or r.author_id = auth.uid() or is_staff())
  order by r.created_at
$$;

-- Staff: what is waiting, and open reports.
create function community_queue() returns table (kind text, id uuid, post_id uuid, title text, body text, author text, family_name text, created_at timestamptz, reports int, report_reasons text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  return query
    select 'post', p.id, p.id, p.title, p.body, community_label(p.author_id, p.anonymous), (select name from families f where f.id = p.family_id), p.created_at,
      (select count(*)::int from community_reports x where x.post_id = p.id and x.resolved_at is null),
      (select string_agg(x.reason, ' / ') from community_reports x where x.post_id = p.id and x.resolved_at is null)
    from community_posts p where p.status = 'held' and p.audience = 'community'
    union all
    select 'reply', r.id, r.post_id, p.title, r.body, community_label(r.author_id, r.anonymous), (select name from families f where f.id = r.family_id), r.created_at,
      (select count(*)::int from community_reports x where x.reply_id = r.id and x.resolved_at is null),
      (select string_agg(x.reason, ' / ') from community_reports x where x.reply_id = r.id and x.resolved_at is null)
    from community_replies r join community_posts p on p.id = r.post_id where r.status = 'held'
    order by 8;
end $$;

-- ---------- writing

create function community_post(t text, b text, tp text, aud text, anon boolean) returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid; st text; s record;
begin
  if not community_member() then raise exception 'The community is not open yet.'; end if;
  if aud = 'family' and my_family_id() is null then raise exception 'Only families can post to their own family.'; end if;
  st := case when is_staff() or aud = 'family' then 'approved' else 'held' end;
  insert into community_posts (author_id, family_id, topic, audience, anonymous, title, body, status)
  values (auth.uid(), my_family_id(), tp, aud, coalesce(anon, false) and not is_staff(), trim(t), trim(b), st) returning id into rid;
  if st = 'held' then
    for s in select id from profiles where role = 'advisor' and status = 'active' loop
      perform notify(s.id, auth.uid(), 'community', 'A community post is waiting for approval', null, '/family/community', '/advisor/community');
    end loop;
  end if;
  return rid;
end $$;

create function community_reply(pid uuid, b text, anon boolean) returns uuid language plpgsql security definer set search_path = public as $$
declare p community_posts; rid uuid; st text; s record;
begin
  select * into p from community_posts where id = pid;
  if p.id is null or not community_sees(p) or p.status <> 'approved' then raise exception 'You cannot reply to this.'; end if;
  st := case when is_staff() or p.audience = 'family' then 'approved' else 'held' end;
  insert into community_replies (post_id, author_id, family_id, anonymous, body, status)
  values (pid, auth.uid(), my_family_id(), coalesce(anon, false) and not is_staff(), trim(b), st) returning id into rid;
  if st = 'held' then
    for s in select id from profiles where role = 'advisor' and status = 'active' loop
      perform notify(s.id, auth.uid(), 'community', 'A community reply is waiting for approval', null, '/family/community', '/advisor/community');
    end loop;
  else
    perform notify(p.author_id, auth.uid(), 'community', 'New reply to your post: ' || p.title, p.family_id, '/family/community', '/advisor/community');
  end if;
  return rid;
end $$;

-- Staff decide: 'approved' or 'declined' (with a note the author sees). Approving closes reports.
create function community_moderate(kind text, rid uuid, decision text, note text default null) returns void language plpgsql security definer set search_path = public as $$
declare author uuid; title_ text; pid uuid; pauthor uuid;
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  if decision not in ('approved', 'declined') then raise exception 'Approve or decline.'; end if;
  if kind = 'post' then
    update community_posts set status = decision, reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(trim(note), '')
      where id = rid and status in ('held', 'approved') returning author_id, title into author, title_;
    update community_reports set resolved_at = now() where post_id = rid and resolved_at is null;
    pid := rid;
  elsif kind = 'reply' then
    update community_replies r set status = decision, reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(trim(note), '')
      where r.id = rid and r.status in ('held', 'approved') returning r.author_id, r.post_id into author, pid;
    update community_reports set resolved_at = now() where reply_id = rid and resolved_at is null;
    select title, author_id into title_, pauthor from community_posts where id = pid;
  else raise exception 'Unknown kind.'; end if;
  if author is null then raise exception 'Nothing to decide on.'; end if;
  perform notify(author, auth.uid(), 'community',
    case when decision = 'approved' then 'Your ' || kind || ' is now visible: ' else 'Your ' || kind || ' was not published: ' end || title_,
    null, '/family/community', '/advisor/community');
  if kind = 'reply' and decision = 'approved' then
    perform notify(pauthor, author, 'community', 'New reply to your post: ' || title_, null, '/family/community', '/advisor/community');
  end if;
end $$;

-- Anyone who can see it may report it; it is held again until staff look.
create function community_report(kind text, rid uuid, reason text) returns void language plpgsql security definer set search_path = public as $$
declare p community_posts; s record;
begin
  if kind = 'post' then select * into p from community_posts where id = rid;
  else select cp.* into p from community_posts cp join community_replies r on r.post_id = cp.id where r.id = rid; end if;
  if p.id is null or not community_sees(p) then raise exception 'You cannot report this.'; end if;
  insert into community_reports (post_id, reply_id, reporter_id, reason)
    values (case when kind = 'post' then rid end, case when kind = 'reply' then rid end, auth.uid(), trim(reason));
  if kind = 'post' then update community_posts set status = 'held' where id = rid and status = 'approved' and audience = 'community';
  else update community_replies set status = 'held' where id = rid and status = 'approved' and p.audience = 'community'; end if;
  for s in select id from profiles where role = 'advisor' and status = 'active' loop
    perform notify(s.id, auth.uid(), 'community', 'Something in the community was reported', null, '/family/community', '/advisor/community');
  end loop;
end $$;

-- Authors may take down their own post or reply.
create function community_withdraw(kind text, rid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if kind = 'post' then update community_posts set status = 'withdrawn' where id = rid and author_id = auth.uid();
  else update community_replies set status = 'withdrawn' where id = rid and author_id = auth.uid(); end if;
  if not found then raise exception 'You can only take down your own.'; end if;
end $$;

-- Notifications get a community kind.
alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check check (kind in ('task', 'message', 'comment', 'document', 'community', 'due', 'request'));

-- Downloads include what you wrote in the community.
create function export_my_community() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'posts', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'title', title, 'body', body, 'audience', audience, 'anonymous', anonymous, 'status', status) order by created_at)
                       from community_posts where author_id = auth.uid()), '[]'::jsonb),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'body', body, 'anonymous', anonymous, 'status', status) order by created_at)
                         from community_replies where author_id = auth.uid()), '[]'::jsonb))
$$;

revoke execute on function community_member(), community_sees(community_posts), community_label(uuid, boolean) from public, anon, authenticated;
revoke execute on function community_feed(), community_replies_of(uuid), community_queue(), community_post(text, text, text, text, boolean),
  community_reply(uuid, text, boolean), community_moderate(text, uuid, text, text), community_report(text, uuid, text), community_withdraw(text, uuid),
  export_my_community() from public, anon;
grant execute on function community_feed(), community_replies_of(uuid), community_queue(), community_post(text, text, text, text, boolean),
  community_reply(uuid, text, boolean), community_moderate(text, uuid, text, text), community_report(text, uuid, text), community_withdraw(text, uuid),
  export_my_community() to authenticated;
