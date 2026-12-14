#!/usr/bin/env bash
set -euo pipefail
case "${1:-}" in
 staging) test "${VERCEL_ENV:-}" = preview && test "${VERCEL_TARGET_ENV:-}" != production ;;
 emulator) test "${VERCEL_ENV:-}" != production && test "${VERCEL_TARGET_ENV:-}" != production ;;
 *) printf 'Choose staging or emulator\n' >&2; exit 2;;
esac
./node_modules/.bin/vite build --mode full-beta
./node_modules/.bin/vite build --config integration/vite.config.mjs --mode "$1" --base=/integrated/
mv dist-integration dist-full-beta/integrated
