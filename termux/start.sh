#!/usr/bin/env bash
# Termux launcher: refresh data, serve the dashboard, and try to open it in a browser.
set -euo pipefail

self="${BASH_SOURCE[0]}"
while [[ -L "$self" ]]; do
  target="$(readlink "$self")"
  if [[ "$target" == /* ]]; then self="$target"; else self="$(dirname "$self")/$target"; fi
done
project="$(cd "$(dirname "$self")/.." && pwd)"
cd "$project"

port="${PORT:-3000}"
bash core/scan.sh --root "${DEVDASH_ROOT:-$HOME}" --depth "${DEVDASH_DEPTH:-2}" --out data/repos.json

if command -v termux-open-url >/dev/null 2>&1; then
  termux-open-url "http://localhost:$port/web/" >/dev/null 2>&1 || true
fi

echo "DevDash: http://localhost:$port/web/"
if command -v bun >/dev/null 2>&1; then
  exec bun serve.ts
elif command -v python >/dev/null 2>&1; then
  echo "bun not found: serving static files only (Refresh button needs bun)."
  exec python -m http.server "$port" --bind 0.0.0.0
else
  echo "Install bun or python to serve the dashboard." >&2
  exit 1
fi
