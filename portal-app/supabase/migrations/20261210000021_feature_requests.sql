-- Feature requests (B18b). Anyone with an account (family, partner, charity or team) can suggest
-- something new for the portal. Each person sees only their own suggestions, with the team's status
-- and reply. The team sees every suggestion, with who sent it and where they are from. The Ops lead
-- is told of each new one in the bell; the sender is told when the team replies.

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('task', 'message', 'comment', 'document', 'community', 'due', 'request'));

create table feature_requests (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  body text check (body is null or char_length(body) <= 2000),
  status text not null default 'new' check (status in ('new', 'considering', 'planned', 'done', 'not_now')),
  roadmap_item text check (roadmap_item is null or roadmap_item ~ '^[A-Z][0-9]{1,2}(\.[0-9]{1,2})?[a-z]?$'),
  reply text check (reply is null or char_length(reply) <= 1000),
  replied_by uuid references profiles on delete set null,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index feature_requests_author on feature_requests (author_id, created_at desc);
alter table feature_requests enable row level security;
revoke all on feature_requests from anon, authenticated;

-- Send a suggestion. Anyone signed in (with two-step where they use it); at most ten a day.
create function submit_feature_request(t text, b text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid; me text := name_of(auth.uid()); u uuid;
begin
  if my_role() is null then raise exception 'Sign in to suggest a feature.'; end if;
  if (select count(*) from feature_requests where author_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'That is ten suggestions today. Thank you; please send more tomorrow.';
  end if;
  insert into feature_requests (author_id, title, body) values (auth.uid(), btrim(t), nullif(btrim(b), '')) returning id into rid;
  for u in select id from profiles where role = 'advisor' and team_role = 'ops' and status = 'active' loop
    perform notify(u, auth.uid(), 'request', me || ' suggested a feature', null, '/suggest', '/advisor/requests');
  end loop;
  return rid;
end $$;

-- Your own suggestions, newest first.
create function my_feature_requests() returns table (id uuid, title text, body text, status text, roadmap_item text, reply text, replied_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select id, title, body, status, roadmap_item, reply, replied_at, created_at
  from feature_requests where author_id = auth.uid() and my_role() is not null
  order by created_at desc
$$;

-- The team's view: every suggestion, with who and from where.
create function feature_request_list() returns table (
  id uuid, title text, body text, status text, roadmap_item text, reply text, replied_at timestamptz, replied_by_name text, created_at timestamptz,
  author_id uuid, author_name text, author_role user_role, family_id uuid, org_name text, is_test boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.title, r.body, r.status, r.roadmap_item, r.reply, r.replied_at, (select name from profiles where id = r.replied_by), r.created_at,
         p.id, p.name, p.role, p.family_id,
         coalesce(f.name, pa.name, c.name, 'Entruvant'), coalesce(f.name ~* '^test\M', false) or p.email like '%@example.com'
  from feature_requests r join profiles p on p.id = r.author_id
  left join families f on f.id = p.family_id left join partners pa on pa.id = p.partner_id left join charities c on c.id = p.charity_id
  where is_staff()
  order by r.created_at desc
$$;

-- The team answers: a status, an optional reply the sender reads, and the roadmap item it became.
create function answer_feature_request(rid uuid, s text, r text default null, item text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a uuid; t text;
begin
  if not is_staff() then raise exception 'Only the Entruvant team can answer suggestions.'; end if;
  update feature_requests set status = s, roadmap_item = nullif(btrim(item), ''),
    reply = nullif(btrim(r), ''), replied_by = case when nullif(btrim(r), '') is not null then auth.uid() else replied_by end,
    replied_at = case when nullif(btrim(r), '') is distinct from reply then now() else replied_at end
  where id = rid returning author_id, title into a, t;
  if a is null then raise exception 'No such suggestion.'; end if;
  perform notify(a, auth.uid(), 'request', 'The Entruvant team answered your suggestion: ' || t, null, '/suggest', '/suggest');
end $$;

-- In "Download my data".
create function export_my_feature_requests() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', title, 'body', body, 'status', status, 'reply', reply, 'at', created_at) order by created_at), '[]'::jsonb)
  from feature_requests where author_id = auth.uid()
$$;

revoke execute on function submit_feature_request(text, text), my_feature_requests(), feature_request_list(),
  answer_feature_request(uuid, text, text, text), export_my_feature_requests() from public, anon;
grant execute on function submit_feature_request(text, text), my_feature_requests(), feature_request_list(),
  answer_feature_request(uuid, text, text, text), export_my_feature_requests() to authenticated;
