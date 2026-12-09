-- A daily "What's new" email to the team. release.sh records each release here as it goes out;
-- at 23:55 UTC the changelog-email function sends what has not been sent yet. No release that day, no email.
-- Holds no family data: only the changelog text, which is already in the portal's code.

create table if not exists changelog_releases (
  release_date date not null,
  title text not null check (length(title) between 1 and 300),
  changes jsonb not null check (jsonb_typeof(changes) = 'array'),
  recorded_at timestamptz not null default now(),
  emailed_at timestamptz,
  primary key (release_date, title)
);

create table if not exists changelog_recipients (
  email text primary key check (email ~ '^[^@\s]+@[^@\s]+$'),
  added_at timestamptz not null default now()
);

-- Closed: no one signed in to the portal reads or writes these. The server function and the
-- release script (through the management API) are the only users.
alter table changelog_releases enable row level security;
alter table changelog_recipients enable row level security;
revoke all on changelog_releases from anon, authenticated;
revoke all on changelog_recipients from anon, authenticated;

-- Hosted database only: once a day, send what was released and not yet emailed.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    perform cron.schedule('changelog-email', '55 23 * * *', $job$
      select net.http_post(
        url := 'https://cmyikhmuqnezwxblrxuo.supabase.co/functions/v1/changelog-email',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret',
          (select decrypted_secret from vault.decrypted_secrets where name = 'hubspot_sync_secret')),
        body := '{}'::jsonb)
      where exists (select 1 from public.changelog_releases where emailed_at is null)
        and exists (select 1 from public.changelog_recipients)
    $job$);
  end if;
end $$;
