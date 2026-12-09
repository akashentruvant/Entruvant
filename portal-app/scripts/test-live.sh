#!/usr/bin/env bash
# Runs src/data/supabase.live.test.ts against a real Supabase project:
# creates throwaway accounts, checks the privacy rules, deletes everything again.
#
# By default it runs against Entruvant TEST, a copy of live's structure with no people and no HubSpot.
# Add --live to run against the live project itself (for example just before a release).
#
# Guardrail: the HubSpot sync is paused for the whole run and resumed afterwards, whatever happens,
# so test families can never reach HubSpot. If the sync cannot be paused, the tests do not run.
# (Second and third lines of defence: the test file refuses to run without LIVE_SYNC_PAUSED, and
# every test family is named "TEST ...", which the sync never sends.)
set -euo pipefail
cd "$(dirname "$0")/.."
LIVE_REF=cmyikhmuqnezwxblrxuo
TEST_REF=gyowyhdjqmizuhuqjlbg
if [ "${1:-}" = "--live" ]; then shift; REF=$LIVE_REF; else REF="${SUPABASE_PROJECT_REF:-$TEST_REF}"; fi
export SUPABASE_PROJECT_REF=$REF
TOKEN="${SUPABASE_ACCESS_TOKEN:-proxy-injected}"

sql() {
  python3 -c 'import json,sys; print(json.dumps({"query": sys.argv[1]}))' "$1" |
    curl -fsS -X POST "https://api.supabase.com/v1/projects/$REF/database/query" \
      -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" --data-binary @-
}
sync_active() { sql "select active from cron.job where jobname = 'hubspot-sync'" | python3 -c 'import json,sys; r=json.load(sys.stdin); print("none" if not r else str(r[0]["active"]).lower())'; }
set_sync() { sql "select cron.alter_job((select jobid from cron.job where jobname = 'hubspot-sync'), active := $1)" >/dev/null; }

if [ "$REF" != "$LIVE_REF" ]; then
  # TEST has no HubSpot sync at all (apply-migrations.py switches it off), so there is nothing to pause.
  [ "$(sync_active)" = none ] || { echo "test-live: the test project has a HubSpot sync job; it should not. Not running." >&2; exit 1; }
  echo "test-live: running against TEST ($REF)."
  LIVE_SYNC_PAUSED=1 exec scripts/with-live-keys.sh npx vitest run src/data/supabase.live.test.ts --testTimeout=20000 "$@"
fi
echo "test-live: running against LIVE."
before=$(sync_active) || { echo "test-live: cannot read the HubSpot sync's state; not running." >&2; exit 1; }
case "$before" in
  true) ;;
  false) echo "test-live: the HubSpot sync is already paused (another run, or paused by hand). Leaving it paused afterwards." >&2 ;;
  *) echo "test-live: no hubspot-sync job found; not running until that is understood." >&2; exit 1 ;;
esac

resume() {
  [ "$before" = true ] || return 0
  for i in 1 2 3; do
    if set_sync true && [ "$(sync_active)" = true ]; then echo "test-live: HubSpot sync resumed."; return 0; fi
    sleep $((i * 3))
  done
  echo "!!! test-live: COULD NOT RESUME THE HUBSPOT SYNC. Families will not reach HubSpot until it is." >&2
  echo "!!! Run: select cron.alter_job((select jobid from cron.job where jobname='hubspot-sync'), active := true);" >&2
  return 1
}
trap resume EXIT

if [ "$before" = true ]; then
  set_sync false
  [ "$(sync_active)" = false ] || { echo "test-live: the HubSpot sync did not pause; not running." >&2; exit 1; }
  echo "test-live: HubSpot sync paused for this run."
fi

LIVE_SYNC_PAUSED=1 scripts/with-live-keys.sh npx vitest run src/data/supabase.live.test.ts --testTimeout=20000 "$@"
