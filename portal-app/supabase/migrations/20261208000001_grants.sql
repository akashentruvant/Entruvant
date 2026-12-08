-- Explicit table access for the API roles. Written here rather than relying on the
-- dashboard's "Grant API access to new tables automatically" (leave that OFF):
-- every grant the portal depends on is in version control.
-- Clients may attempt these operations; row-level security decides which rows.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
-- The activity log is append-only via triggers; the HubSpot queue is server-only.
revoke update, delete on audit_events from authenticated;
revoke insert, update, delete on outbox from authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
-- Signed-out visitors get nothing but the invitation lookup (granted in the init migration).
revoke all on all tables in schema public from anon;
