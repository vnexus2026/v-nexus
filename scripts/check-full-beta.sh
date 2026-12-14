#!/usr/bin/env bash
set -euo pipefail
node integration/emulator-check.mjs
python -m http.server 3413 --bind 127.0.0.1 --directory dist-full-beta &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for attempt in {1..20}; do
  if curl --silent --fail http://127.0.0.1:3413/ >/dev/null; then
    python checks/full-beta.py
    exit 0
  fi
  kill -0 "$server"
  sleep 1
done
exit 1
