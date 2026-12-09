#!/usr/bin/env python3
"""Compares the live and TEST databases' structure and permissions, never their data.
Prints every difference; exits 1 if there is any. Run it after applying a migration to both.

  python3 scripts/compare-projects.py
"""
import json, os, sys, urllib.request

LIVE, TEST = 'cmyikhmuqnezwxblrxuo', 'gyowyhdjqmizuhuqjlbg'
token = os.environ.get('SUPABASE_ACCESS_TOKEN', 'proxy-injected')
CHECKS = {
    'tables': "select relname || ' rls=' || relrowsecurity x from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    'table rights': "select grantee || ' ' || table_name || ' ' || string_agg(privilege_type, ',' order by privilege_type) x from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated') group by grantee, table_name",
    'function rights': "select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') anon=' || has_function_privilege('anon', p.oid, 'execute') || ' auth=' || has_function_privilege('authenticated', p.oid, 'execute') x from pg_proc p where pronamespace = 'public'::regnamespace",
    'function code': "select p.proname || ' ' || md5(pg_get_functiondef(p.oid)) x from pg_proc p where pronamespace = 'public'::regnamespace",
    'access rules': "select schemaname || '.' || tablename || '.' || policyname || ' ' || cmd || ' ' || md5(coalesce(qual, '') || coalesce(with_check, '')) x from pg_policies where schemaname in ('public', 'storage')",
    'triggers': "select tgrelid::regclass || '.' || tgname x from pg_trigger where not tgisinternal",
    'enum values': "select t.typname || '.' || e.enumlabel x from pg_enum e join pg_type t on t.oid = e.enumtypid",
    'migrations': "select version x from supabase_migrations.schema_migrations",
    'buckets': "select id || ' public=' || public x from storage.buckets",
}

def q(ref, sql):
    r = urllib.request.Request(f'https://api.supabase.com/v1/projects/{ref}/database/query', data=json.dumps({'query': sql}).encode(),
                               headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'}, method='POST')
    return {row['x'] for row in json.loads(urllib.request.urlopen(r).read())}

drift = 0
for name, sql in CHECKS.items():
    live, test = q(LIVE, sql), q(TEST, sql)
    for x in sorted(live - test): print(f'{name}: only on live: {x}'); drift += 1
    for x in sorted(test - live): print(f'{name}: only on TEST: {x}'); drift += 1
print('no differences' if not drift else f'{drift} difference(s)')
sys.exit(1 if drift else 0)
