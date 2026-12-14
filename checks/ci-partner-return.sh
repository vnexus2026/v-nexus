#!/usr/bin/env bash
set -euo pipefail
test -f dist-demo/index.html
python -m http.server 3412 --bind 127.0.0.1 --directory dist-demo &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for attempt in {1..20}; do
  if curl --silent --fail http://127.0.0.1:3412/ >/dev/null; then
    python checks/partner_card_return.py
    exit 0
  fi
  kill -0 "$server"
  sleep 1
done
echo 'Local mock UI did not respond' >&2
exit 1
