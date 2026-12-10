-- Phase C (C3): the assistant's log. Every question and answer is recorded.
-- The assistant answers only from what the person asking may see: the server function reads the portal AS
-- THEM, so the database's own rules apply. This table holds what was asked and answered, which can quote
-- private things, so it is closed to everyone signed in, staff included. Only the server function writes it
-- (and reads it, to count a person's questions for the daily limit). The team sees counts, never content.
-- Rows are kept 90 days.

create table assistant_log (
  id bigint generated always as identity primary key,
  user_id uuid references profiles on delete cascade,
  role text not null,
  family_id uuid references families on delete cascade,
  at timestamptz not null default now(),
  question text not null default '',
  answer text not null default '',
  -- Names of the tools it used (what it looked at), never their results.
  tools text[] not null default '{}',
  model text not null default '',
  stop_reason text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  ms int not null default 0,
  error text
);
create index on assistant_log (user_id, at);
alter table assistant_log enable row level security;
revoke all on assistant_log from anon, authenticated;
grant select, insert on assistant_log to service_role;
grant usage on sequence assistant_log_id_seq to service_role;

-- Ops: how much it is used, by day and role. Counts only.
create function assistant_usage(days int default 30) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('day', d, 'role', r, 'questions', n, 'people', p, 'errors', e, 'input_tokens', i, 'output_tokens', o) order by d desc, r), '[]')
  from (select (at at time zone 'utc')::date d, role r, count(*) n, count(distinct user_id) p, count(error) e, sum(input_tokens) i, sum(output_tokens) o
        from assistant_log where at > now() - make_interval(days => least(greatest(days, 1), 90)) group by 1, 2) x
  where coalesce((select is_staff() and team_role = 'ops' from profiles where id = auth.uid()), false)
$$;
revoke execute on function assistant_usage(int) from public, anon;
grant execute on function assistant_usage(int) to authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('assistant-log-retention', '37 3 * * *', $job$ delete from public.assistant_log where at < now() - interval '90 days' $job$);
  end if;
end $$;
