#!/usr/bin/env bash
# Release the portal: stamps the changelog, checks, and (with --push) publishes to portal.entruvant.com.
#   bash scripts/release.sh           check and stamp only (commits the stamp, pushes nothing)
#   bash scripts/release.sh --push   also push to the portal branch (Cloudflare deploys it)
# The changelog is part of every release: code changes since the last release need a release dated
# 'next' at the top of src/changelog.ts. This script gives it today's date. Releasing requires approval.
set -euo pipefail
cd "$(dirname "$0")/.."
PUSH=${1:-}
LOG=src/changelog.ts
[ -z "$(git status --porcelain)" ] || { echo "release: commit or stash your changes first." >&2; exit 1; }
git fetch -q origin portal:refs/remotes/origin/portal
BASE=origin/portal
CODE=$(git diff --name-only "$BASE"..HEAD -- src public index.html | grep -v -E '\.test\.ts$' || true)
NEXT=$(grep -c "date: 'next'" "$LOG" || true)
if [ "$NEXT" -gt 1 ]; then echo "release: more than one 'next' release in $LOG; merge them." >&2; exit 1; fi
if [ -n "$CODE" ] && [ "$NEXT" -eq 0 ]; then
  echo "release: these changed since the last release, but $LOG has no release dated 'next':" >&2
  echo "$CODE" | sed 's/^/  /' >&2
  echo "Add what changed (family / partner / team lines), then run this again." >&2
  exit 1
fi
npx tsc -b
npx vitest run >/dev/null
# The guides: any page whose screens changed since it was last read stops the release (scripts/docs-check.mjs).
node --no-warnings scripts/docs-check.mjs
if [ "$NEXT" -eq 1 ]; then
  TODAY=$(TZ=Europe/London date +%F)
  sed -i "s/date: 'next'/date: '$TODAY'/" "$LOG"
  TITLE=$(grep -A1 "date: '$TODAY'" "$LOG" | sed -n "s/.*title: '\(.*\)',/\1/p" | head -1)
  git commit -qm "What's new, $TODAY: ${TITLE:-release}" -- "$LOG"
  echo "release: changelog dated $TODAY (${TITLE:-untitled})."
fi
if [ "$PUSH" = "--push" ]; then
  SHA=$(git rev-parse HEAD)
  git push -q origin "$SHA:portal"
  git push -q origin HEAD
  echo "release: pushed $SHA to portal. Cloudflare is building it."
  # The team's daily What's new email (migration 0040) sends what is recorded here; a failure never blocks a release.
  python3 scripts/record-release.py "$(TZ=Europe/London date +%F)" || echo "release: could not record the release for the daily email; run scripts/record-release.py." >&2
else
  echo "release: ready. Nothing pushed; run with --push to publish."
fi
