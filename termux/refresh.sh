#!/usr/bin/env bash
# One-shot refresh, suitable for a Termux widget or Tasker shortcut.
set -euo pipefail

self="${BASH_SOURCE[0]}"
while [[ -L "$self" ]]; do
  target="$(readlink "$self")"
  if [[ "$target" == /* ]]; then self="$target"; else self="$(dirname "$self")/$target"; fi
done
project="$(cd "$(dirname "$self")/.." && pwd)"
cd "$project"

bash core/scan.sh --root "${DEVDASH_ROOT:-$HOME}" --depth "${DEVDASH_DEPTH:-2}" --out data/repos.json
bash cli/devdash.sh stats

if command -v termux-notification >/dev/null 2>&1 && [[ "${DEVDASH_NOTIFY:-0}" == "1" ]]; then
  termux-notification --title "DevDash" --content "Repository index refreshed" >/dev/null 2>&1 || true
fi
