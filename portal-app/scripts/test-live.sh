#!/usr/bin/env bash
# Runs src/data/supabase.live.test.ts against the live Supabase project:
# creates throwaway accounts, checks the privacy rules, deletes everything again.
set -euo pipefail
cd "$(dirname "$0")/.."
exec scripts/with-live-keys.sh npx vitest run src/data/supabase.live.test.ts "$@"
