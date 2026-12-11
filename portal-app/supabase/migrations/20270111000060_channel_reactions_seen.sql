-- B34.9 Staff channels, part two: emoji reactions on posts and replies, and who has seen each post.
-- Reactions come from a fixed set (no free text). "Seen" is worked out from when each colleague last
-- opened the channel (channel_state.last_read_at), so nothing new is recorded for it.
-- The new table is closed like the others: everything goes through the functions below.

create table channel_reactions (
  id bigserial primary key,
  post_id uuid references channel_posts on delete cascade,
  reply_id uuid references channel_replies on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '🙏', '🎉', '👏', '😂', '👀', '✅')),
  at timestamptz not null default now(),
  check ((post_id is null) <> (reply_id is null))
);
create unique index on channel_reactions (post_id, user_id, emoji) where post_id is not null;
create unique index on channel_reactions (reply_id, user_id, emoji) where reply_id is not null;
alter table channel_reactions enable row level security;
revoke all on channel_reactions from anon, authenticated;
revoke all on sequence channel_reactions_id_seq from anon, authenticated;

-- Add or take back a reaction (on a post, or on a reply). Returns true when it is now on.
create function channel_react(post uuid default null, reply uuid default null, emoji_ text default '👍') returns boolean
language plpgsql security definer set search_path = public as $$
declare ch channels; pid uuid;
begin
  if not is_staff() then raise exception 'Only the Entruvant team can react in channels'; end if;
  if (post is null) = (reply is null) then raise exception 'React to a post or a reply'; end if;
  pid := coalesce(post, (select r.post_id from channel_replies r where r.id = reply));
  select c.* into ch from channels c join channel_posts p on p.channel_id = c.id where p.id = pid;
  if ch.id is null or ch.archived then raise exception 'That post is not open'; end if;
  if post is not null then
    delete from channel_reactions where post_id = post and user_id = auth.uid() and emoji = emoji_;
  else
    delete from channel_reactions where reply_id = reply and user_id = auth.uid() and emoji = emoji_;
  end if;
  if found then return false; end if;
  insert into channel_reactions (post_id, reply_id, user_id, emoji) values (post, reply, auth.uid(), emoji_);
  return true;
end $$;

-- The reactions on one post or reply, grouped by emoji, in a fixed order.
create function channel_reactions_of(post uuid, reply uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('emoji', g.emoji, 'n', g.n, 'mine', g.mine, 'names', g.names) order by g.first), '[]'::jsonb)
  from (select x.emoji, count(*) as n, bool_or(x.user_id = auth.uid()) as mine,
               jsonb_agg(name_of(x.user_id) order by x.at) as names, min(x.at) as first
          from channel_reactions x
         where (post is not null and x.post_id = post) or (reply is not null and x.reply_id = reply)
         group by x.emoji) g
$$;
revoke execute on function channel_reactions_of(uuid, uuid) from public, anon, authenticated;

-- The feed again, now with reactions, and who has opened the channel since each post arrived.
create or replace function channel_feed(ch uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only the Entruvant team can read channels'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'channelId', p.channel_id, 'authorId', p.author_id, 'authorName', name_of(p.author_id),
      'title', p.title, 'body', p.body, 'pinned', p.pinned, 'at', p.at, 'editedAt', p.edited_at,
      'reactions', channel_reactions_of(p.id, null),
      'seenBy', coalesce((select jsonb_agg(jsonb_build_object('id', s.user_id, 'name', name_of(s.user_id)) order by s.last_read_at)
                          from channel_state s join profiles pr on pr.id = s.user_id
                         where s.channel_id = p.channel_id and s.last_read_at >= p.at and s.user_id is distinct from p.author_id
                           and pr.role = 'advisor' and pr.status = 'active'), '[]'::jsonb),
      'replies', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'authorId', r.author_id, 'authorName', name_of(r.author_id), 'body', r.body, 'at', r.at,
                                                               'reactions', channel_reactions_of(null, r.id)) order by r.at)
                           from channel_replies r where r.post_id = p.id), '[]'::jsonb)
    ) order by p.pinned desc, p.at desc)
    from channel_posts p where p.channel_id = ch), '[]'::jsonb);
end $$;

-- Your own data export: your reactions too.
create or replace function export_my_channel_posts() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'posts', coalesce((select jsonb_agg(jsonb_build_object('channel', c.name, 'at', p.at, 'title', p.title, 'body', p.body) order by p.at)
                       from channel_posts p join channels c on c.id = p.channel_id where p.author_id = auth.uid()), '[]'::jsonb),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('at', r.at, 'body', r.body) order by r.at)
                         from channel_replies r where r.author_id = auth.uid()), '[]'::jsonb),
    'reactions', coalesce((select jsonb_agg(jsonb_build_object('at', x.at, 'emoji', x.emoji) order by x.at)
                           from channel_reactions x where x.user_id = auth.uid()), '[]'::jsonb))
$$;

revoke execute on function channel_react(uuid, uuid, text) from public, anon;
grant execute on function channel_react(uuid, uuid, text) to authenticated;
