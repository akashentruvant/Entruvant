-- HubSpot delivery. The hubspot-sync server function reads the outbox and updates HubSpot:
-- one company and one "Family Journey" deal per family, a contact per member.
-- Only names, emails and journey stages leave the portal. Never answers, ratings, documents or messages.

-- Which HubSpot records belong to which family. Server only: no client can read or write it.
create table hubspot_links (
  family_id uuid primary key references families on delete cascade,
  company_id text,
  deal_id text,
  updated_at timestamptz not null default now()
);
alter table hubspot_links enable row level security;
revoke all on hubspot_links from anon, authenticated;
grant all on hubspot_links to service_role;

-- Queue entries now carry the family's id, so a renamed family stays linked.
create or replace function families_after_write() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform create_stage_tasks(new.id);
    insert into outbox (kind, payload) values ('family.created', jsonb_build_object('family_id', new.id, 'family', new.name, 'stage', new.stage));
  elsif new.stage is distinct from old.stage then
    perform create_stage_tasks(new.id);
    perform log_event(new.id, 'changed_stage', new.stage::text);
    insert into outbox (kind, payload) values ('family.stage_changed', jsonb_build_object('family_id', new.id, 'family', new.name, 'stage', new.stage));
  end if;
  return null;
end $$;

-- Every five minutes, ask hubspot-sync to deliver the queue. Only where pg_cron and pg_net exist
-- (the hosted database), so the local test database still runs this file. The function checks a
-- shared secret kept in Vault as 'hubspot_sync_secret' and in the function's secrets as SYNC_SECRET.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('hubspot-sync', '*/5 * * * *', $job$
      select net.http_post(
        url := 'https://cmyikhmuqnezwxblrxuo.supabase.co/functions/v1/hubspot-sync',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret',
          (select decrypted_secret from vault.decrypted_secrets where name = 'hubspot_sync_secret')),
        body := '{}'::jsonb)
      where exists (select 1 from public.outbox where status = 'pending')
    $job$);
  end if;
end $$;
