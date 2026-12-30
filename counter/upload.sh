#!/usr/bin/env bash
# Puts the counter on its host. ONLY ON THE DESIGNER'S WORD. Needs WRANGLER, COUNTER_DB_ID, CLOUDFLARE_API_TOKEN,
# and CLOUDFLARE_ACCOUNT_ID in the environment (none of them ever in this repository).
set -euo pipefail
cd "$(dirname "$0")"
: "${COUNTER_DB_ID:?}" "${WRANGLER:?}" "${CLOUDFLARE_API_TOKEN:?}" "${CLOUDFLARE_ACCOUNT_ID:?}"
export WRANGLER_SEND_METRICS=false CI=1
cfg=$(mktemp ./.wrangler-XXXX.jsonc); trap 'rm -f "$cfg"' EXIT
sed "s/SET-WHEN-MADE/$COUNTER_DB_ID/" wrangler.jsonc > "$cfg"
"$WRANGLER" d1 execute foreverhome-download --config "$cfg" --remote --yes --file schema.sql
"$WRANGLER" deploy --config "$cfg"
