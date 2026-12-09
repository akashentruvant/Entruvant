-- Roadmap votes (B18). Family members can say "we would use this" on a roadmap item that is not built yet,
-- with an optional line on why. The team sees every vote, by family, on Feature requests.
-- Families see only their own family's votes: never counts or names from other families.
-- Roadmap items live in the code (src/roadmap.ts), so votes key on the item's id (A1, B6 ...).
-- Depends only on the base schema, so it can go live before or after 0017 and 0018.

create table roadmap_votes (
  item_id text not null check (item_id ~ '^[A-Z][0-9]{1,2}(\.[0-9]{1,2})?[a-z]?$'),
  user_id uuid not null references profiles on delete cascade,
  family_id uuid not null references families on delete cascade,
  note text check (note is null or char_length(note) between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);
create index roadmap_votes_family on roadmap_votes (family_id);
alter table roadmap_votes enable row level security;
-- No policies and no grants: only the functions below read or write it.
revoke all on roadmap_votes from anon, authenticated;

-- Vote, change the note, or take the vote back. Family members only, signed in with two-step.
create function roadmap_vote(item text, on_ boolean, why text default null) returns void
language plpgsql security definer set search_path = public as $$
declare fam uuid := my_family_id();
begin
  if fam is null or my_role() is distinct from 'family' then raise exception 'Only family members can vote on the roadmap.'; end if;
  if on_ then
    insert into roadmap_votes (item_id, user_id, family_id, note)
    values (item, auth.uid(), fam, nullif(btrim(why), ''))
    on conflict (item_id, user_id) do update set note = excluded.note;
  else
    delete from roadmap_votes where item_id = item and user_id = auth.uid();
  end if;
end $$;

-- A family member's view: votes from their own family only.
create function my_roadmap_votes() returns table (item_id text, user_id uuid, name text, note text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select v.item_id, v.user_id, p.name, v.note, v.user_id = auth.uid(), v.created_at
  from roadmap_votes v join profiles p on p.id = v.user_id
  where my_role() = 'family' and v.family_id = my_family_id()
  order by v.created_at
$$;

-- The team's view: every vote, with the family, newest first.
create function roadmap_vote_list() returns table (item_id text, user_id uuid, name text, family_id uuid, family_name text, is_test boolean, note text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select v.item_id, v.user_id, p.name, v.family_id, f.name, f.name ~* '^test\M', v.note, v.created_at
  from roadmap_votes v join profiles p on p.id = v.user_id join families f on f.id = v.family_id
  where is_staff()
  order by v.created_at desc
$$;

-- In "Download my data".
create function export_my_roadmap_votes() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('item', item_id, 'note', note, 'at', created_at) order by created_at), '[]'::jsonb)
  from roadmap_votes where user_id = auth.uid()
$$;

revoke execute on function roadmap_vote(text, boolean, text), my_roadmap_votes(), roadmap_vote_list(), export_my_roadmap_votes() from public, anon;
grant execute on function roadmap_vote(text, boolean, text), my_roadmap_votes(), roadmap_vote_list(), export_my_roadmap_votes() to authenticated;
