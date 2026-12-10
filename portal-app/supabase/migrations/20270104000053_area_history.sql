-- B5 Ten areas over time. Each person rates ten areas twice: where it stands today, and where they hope it will be in a year.
-- Until now only the latest rating was kept. This keeps a check-in per person, area and day, so the family and their
-- adviser can see the change: the first rating, the latest, and whether what was hoped for a year ago came true.
--
-- Who sees what (the same as the ratings themselves):
--   the person: their own history.
--   the family's adviser: the history of the families they advise.
--   other members of the family, the Giving adviser, partners, charities: nothing.
-- Nobody writes it directly: a trigger on ratings records each save. Saving twice on one day keeps the last.

create table rating_history (
  user_id uuid not null references profiles on delete cascade,
  family_id uuid not null references families on delete cascade,
  area text not null check (length(area) between 1 and 80),
  on_day date not null default current_date,
  now_score int not null check (now_score between 1 and 10),
  hope_score int not null check (hope_score between 1 and 10),
  recorded_at timestamptz not null default now(),
  primary key (user_id, area, on_day)
);
create index rating_history_family on rating_history (family_id, user_id);

alter table rating_history enable row level security;
revoke all on rating_history from anon, authenticated;
grant select on rating_history to authenticated;
create policy rating_history_read on rating_history for select using (user_id = auth.uid() or is_advisor_of(family_id));

create function record_rating_history() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into rating_history (user_id, family_id, area, on_day, now_score, hope_score, recorded_at)
  values (new.user_id, new.family_id, new.area, (new.updated_at at time zone 'UTC')::date, new.now_score, new.hope_score, new.updated_at)
  on conflict (user_id, area, on_day) do update set now_score = excluded.now_score, hope_score = excluded.hope_score, recorded_at = excluded.recorded_at;
  return new;
end $$;
revoke all on function record_rating_history() from public, anon, authenticated;

create trigger ratings_history after insert or update of now_score, hope_score on ratings
  for each row execute function record_rating_history();

-- Today's ratings become the first check-in.
insert into rating_history (user_id, family_id, area, on_day, now_score, hope_score, recorded_at)
select user_id, family_id, area, (updated_at at time zone 'UTC')::date, now_score, hope_score, updated_at from ratings
on conflict do nothing;

-- Part of "Download my information".
create function export_my_rating_history() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('area', area, 'day', on_day, 'today', now_score, 'in_a_year', hope_score) order by area, on_day), '[]')
  from rating_history where user_id = auth.uid()
$$;
revoke all on function export_my_rating_history() from public, anon;
grant execute on function export_my_rating_history() to authenticated;
