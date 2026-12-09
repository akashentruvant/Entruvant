#!/usr/bin/env python3
"""Applies migration files to a Supabase project through the management API, recording each one.

  SUPABASE_PROJECT_REF=<ref> python3 scripts/apply-migrations.py supabase/migrations/2026...sql ...
  python3 scripts/apply-migrations.py --all          # every migration not yet recorded, in file order

Guardrails:
- Without SUPABASE_PROJECT_REF it targets the TEST project. Live needs --live, so live is never touched by accident.
- On any project but live, the live address in a migration is rewritten to that project's own, and afterwards
  the HubSpot sync and email jobs are switched off: a test database never reaches HubSpot or sends email.
"""
import glob, json, os, sys, urllib.request, urllib.error

LIVE = 'cmyikhmuqnezwxblrxuo'
TEST = 'gyowyhdjqmizuhuqjlbg'
args = [a for a in sys.argv[1:] if not a.startswith('--')]
flags = {a for a in sys.argv[1:] if a.startswith('--')}
ref = os.environ.get('SUPABASE_PROJECT_REF') or (LIVE if '--live' in flags else TEST)
if ref == LIVE and '--live' not in flags:
    sys.exit('apply-migrations: that is the live project; add --live if you mean it.')
token = os.environ.get('SUPABASE_ACCESS_TOKEN', 'proxy-injected')

def q(sql):
    r = urllib.request.Request(f'https://api.supabase.com/v1/projects/{ref}/database/query',
                               data=json.dumps({'query': sql}).encode(), method='POST',
                               headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'})
    try:
        return json.loads(urllib.request.urlopen(r).read() or b'null')
    except urllib.error.HTTPError as e:
        raise SystemExit(f'apply-migrations: {e.code} {e.read().decode()[:600]}')

q("create schema if not exists supabase_migrations; create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)")
done = {r['version'] for r in q('select version from supabase_migrations.schema_migrations') or []}
files = sorted(glob.glob(os.path.join(os.path.dirname(__file__), '..', 'supabase', 'migrations', '*.sql'))) if '--all' in flags else args
for f in files:
    b = os.path.basename(f)
    ver, name = b[:-4].split('_', 1)
    if ver in done:
        continue
    sql = open(f).read()
    if ref != LIVE:
        sql = sql.replace(f'{LIVE}.supabase.co', f'{ref}.supabase.co')
    q(f"begin;\n{sql}\n;insert into supabase_migrations.schema_migrations (version, name) values ('{ver}', '{name}');\ncommit;")
    print('applied', b)
if ref != LIVE:
    q("""do $$ begin
      if exists (select 1 from pg_namespace where nspname = 'cron') then
        perform cron.unschedule(jobname) from cron.job where jobname in ('hubspot-sync', 'notify-email');
      end if; end $$""")
q("notify pgrst, 'reload schema'")
print('latest:', q('select max(version) v from supabase_migrations.schema_migrations')[0]['v'], 'on', 'LIVE' if ref == LIVE else ref)
