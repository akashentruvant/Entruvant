#!/usr/bin/env bash
# Builds the portal and uploads dist/ to Cloudflare Pages (project entruvant-portal) through the
# direct-upload API. Needs CLOUDFLARE_API_TOKEN (Pages: Edit) and CLOUDFLARE_ACCOUNT_ID.
# (Plain `wrangler pages deploy dist --project-name entruvant-portal` also works outside the Claude sandbox.)
set -euo pipefail
cd "$(dirname "$0")/.."
: "${CLOUDFLARE_ACCOUNT_ID:?set CLOUDFLARE_ACCOUNT_ID}"
npm run build
cd dist
MAN='{'; F=()
while IFS= read -r -d '' f; do
  p="/${f#./}"; [ "$p" = "/_redirects" ] && continue
  h=$( (cat "$f"; printf '%s' "$p") | sha256sum | cut -c1-32)
  MAN+="\"$p\":\"$h\","; F+=(-F "$h=@$f")
done < <(find . -type f -print0)
MAN="${MAN%,}}"
curl -fsS -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN:-proxy-injected}" \
  --form-string "manifest=$MAN" --form-string "branch=${BRANCH:-main}" -F "_redirects=@_redirects" "${F[@]}" \
  "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/entruvant-portal/deployments" \
  | python3 -c "import json,sys;d=json.load(sys.stdin);print('deployed:',d['result']['url'])"
