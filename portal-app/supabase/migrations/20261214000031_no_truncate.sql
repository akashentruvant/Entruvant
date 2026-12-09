-- 0031: signed-in users and visitors may never wipe a table, define triggers on one, or reference it.
-- Found 9 Dec 2026 by comparing live and TEST: TRUNCATE, TRIGGER and REFERENCES were granted on 26 tables
-- (by the platform's default grants). The app never uses them, and TRUNCATE ignores row-level security,
-- so the access log could in principle be emptied. Nothing in the app or its API sends these commands;
-- this takes away the right itself, now and for every table created later.

revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke truncate, trigger, references on tables from anon, authenticated;
