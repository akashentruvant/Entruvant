#!/usr/bin/env bash
# Before a git commit that changes the portal's code: there must be an unreleased ('next') entry in
# portal-app/src/changelog.ts saying what changed. Keeps What's new complete without anyone remembering.
# Skip once with [no-changelog] in the commit message (for changes nobody would notice).
cmd=$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("tool_input",{}).get("command",""))' 2>/dev/null)
case "$cmd" in *"git commit"*) ;; *) exit 0 ;; esac
case "$cmd" in *"[no-changelog]"*|*"What's new, "*) exit 0 ;; esac
root=$(git -C "${CLAUDE_PROJECT_DIR:-.}" rev-parse --show-toplevel 2>/dev/null) || exit 0
log="$root/portal-app/src/changelog.ts"
[ -f "$log" ] || exit 0
changed=$( { git -C "$root" diff --name-only HEAD; git -C "$root" ls-files --others --exclude-standard; } 2>/dev/null \
  | grep -E '^portal-app/(src|public)/' | grep -v -E '\.test\.ts$|^portal-app/src/changelog\.ts$' )
[ -n "$changed" ] || exit 0
grep -q "date: 'next'" "$log" && exit 0
echo "This commit changes the portal, but portal-app/src/changelog.ts has no release dated 'next'. Add one at the top saying what changed (family, partner and team lines, written for each), then commit. For a change nobody would notice, put [no-changelog] in the message." >&2
exit 2
