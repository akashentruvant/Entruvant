-- The server functions (supabase/functions) run as service_role: they create sign-in
-- accounts for invitations and write the matching audit and HubSpot entries. That role
-- bypasses row-level security by design and is never available to the browser.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
