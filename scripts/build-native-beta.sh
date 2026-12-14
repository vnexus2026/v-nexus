#!/usr/bin/env bash
set -euo pipefail
case "${1:-}" in
  staging) test "${VERCEL_ENV:-}" = preview; mode=native-staging;;
  emulator) mode=native-emulator;;
  *) exit 2;;
esac
test "${VERCEL_ENV:-}" != production
test "${VERCEL_TARGET_ENV:-}" != production
./node_modules/.bin/vite build --mode "$mode"
./node_modules/.bin/vite build --config native-beta/vite.config.mjs --mode "$mode"
