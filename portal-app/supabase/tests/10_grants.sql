-- Supabase's default privileges: clients may attempt anything; RLS decides.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke update, delete on audit_events from authenticated;
revoke insert, update, delete on outbox from authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
