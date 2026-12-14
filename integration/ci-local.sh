#!/usr/bin/env bash
set -euo pipefail
node integration/emulator-check.mjs
./node_modules/.bin/vite --config integration/vite.config.mjs --mode emulator &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for attempt in {1..25}; do
  if curl --silent --fail http://127.0.0.1:4181/ >/dev/null; then
    python integration/browser-check.py
    exit 0
  fi
  kill -0 "$server"
  sleep 1
done
echo 'Local Vite did not respond' >&2
exit 1
