#!/usr/bin/env bash
# The counts for each month: every address once ('all'), and once for each version it downloaded. Needs WRANGLER,
# COUNTER_DB_ID, and the host's key in the environment (none of them ever in this repository).
set -euo pipefail
cd "$(dirname "$0")"
: "${COUNTER_DB_ID:?}" "${WRANGLER:?}"
cfg=$(mktemp ./.wrangler-XXXX.jsonc); trap 'rm -f "$cfg"' EXIT
sed "s/SET-WHEN-MADE/$COUNTER_DB_ID/" wrangler.jsonc > "$cfg"
"$WRANGLER" d1 execute foreverhome-download --config "$cfg" --remote --command \
  "SELECT substr(day, 1, 7) AS month, version, SUM(addresses) AS addresses FROM days GROUP BY 1, 2 ORDER BY 1 DESC, 3 DESC"
