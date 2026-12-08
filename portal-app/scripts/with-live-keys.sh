#!/usr/bin/env bash
# Runs a command with the live project's URL and keys in its environment (never printed).
#   scripts/with-live-keys.sh node scripts/add-staff.mjs someone@entruvant.com "Full Name"
set -euo pipefail
REF="${SUPABASE_PROJECT_REF:-cmyikhmuqnezwxblrxuo}"
TOKEN="${SUPABASE_ACCESS_TOKEN:-proxy-injected}"
KEYS=$(curl -fsS -H "Authorization: Bearer $TOKEN" "https://api.supabase.com/v1/projects/$REF/api-keys?reveal=true")
pick() { python3 -c "import json,sys;print(next(k['api_key'] for k in json.load(sys.stdin) if k['name']=='$1'))" <<<"$KEYS"; }
export LIVE_SUPABASE_URL="https://$REF.supabase.co"
export LIVE_SUPABASE_ANON_KEY="$(pick anon)"
export LIVE_SUPABASE_SERVICE_KEY="$(pick service_role)"
export NODE_USE_ENV_PROXY="${NODE_USE_ENV_PROXY:-1}"
exec "$@"
