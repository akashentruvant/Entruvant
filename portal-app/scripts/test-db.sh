#!/usr/bin/env bash
# Applies the migrations to a throwaway local Postgres database and runs the privacy tests.
# Needs a local Postgres you can reach as a superuser (PGUSER/PGHOST as usual).
set -euo pipefail
cd "$(dirname "$0")/../supabase"
DB="entruvant_policy_test_$$"
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
run() { psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$1"; }
run tests/00_supabase_stub.sql
for m in migrations/*.sql; do run "$m"; done
run tests/10_grants.sql
run tests/20_seed.sql
psql -q -t -v ON_ERROR_STOP=1 -d "$DB" -f tests/policies.test.sql 2>&1 | sed -n 's/^psql:[^ ]* NOTICE:  //p; /PASSED/p; /FAIL/p'
