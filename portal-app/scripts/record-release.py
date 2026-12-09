#!/usr/bin/env python3
"""Records released changelog entries on live, for the team's daily "What's new" email (migration 0040).

  python3 scripts/record-release.py 2026-12-09     # every release dated that day
Run by release.sh after a push. Safe to run again: a release already recorded is updated, not repeated,
and one already emailed stays emailed. Only the changelog text is sent: no family data is in it.
"""
import json, os, subprocess, sys, urllib.request

LIVE = 'cmyikhmuqnezwxblrxuo'
day = sys.argv[1]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = subprocess.run(['node', '--no-warnings', '-e',
  "import('./src/changelog.ts').then(m => console.log(JSON.stringify(m.CHANGELOG.filter(r => r.date === process.argv[1]))))", day],
  cwd=root, capture_output=True, text=True, check=True).stdout
releases = json.loads(out)
if not releases:
    print(f'record-release: nothing dated {day}.'); sys.exit(0)
def lit(s): return "'" + s.replace("'", "''") + "'"
values = ',\n'.join(f"({lit(day)}::date, {lit(r['title'])}, {lit(json.dumps(r['changes']))}::jsonb)" for r in releases)
sql = f"""insert into changelog_releases (release_date, title, changes) values {values}
  on conflict (release_date, title) do update set changes = excluded.changes"""
req = urllib.request.Request(f'https://api.supabase.com/v1/projects/{LIVE}/database/query', method='POST',
  data=json.dumps({'query': sql}).encode(), headers={'Authorization': 'Bearer ' + os.environ.get('SUPABASE_ACCESS_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
urllib.request.urlopen(req).read()
print(f'record-release: {len(releases)} release(s) dated {day} recorded for the daily email.')
