#!/usr/bin/env bash
set -euo pipefail
node integration/emulator-check.mjs
python -m http.server 3414 --bind 127.0.0.1 --directory dist-demo &
base=$!
./node_modules/.bin/vite preview --mode native-emulator --host 127.0.0.1 --port 3415 --strictPort &
candidate=$!
trap 'kill "$base" "$candidate" 2>/dev/null || true' EXIT
for attempt in {1..20}; do
  if curl -fs http://127.0.0.1:3414/ >/dev/null && curl -fs http://127.0.0.1:3415/ >/dev/null; then
    python checks/native-layout.py
    python checks/native-flows.py
    exit 0
  fi
  kill -0 "$base" "$candidate"
  sleep 1
done
exit 1
