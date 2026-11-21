#!/usr/bin/env bash
# Install convenient commands into $PREFIX/bin (or ~/.local/bin).
set -euo pipefail

project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
bindir="${PREFIX:-$HOME/.local}/bin"
mkdir -p "$bindir" "$project/data"

ln -sf "$project/cli/devdash.sh"       "$bindir/devdash"
ln -sf "$project/cli/devdash.ts"       "$bindir/devdash-ts"
ln -sf "$project/cli/devdash.py"       "$bindir/devdash-py"
ln -sf "$project/termux/refresh.sh"    "$bindir/devdash-refresh"
ln -sf "$project/termux/start.sh"      "$bindir/devdash-start"

echo "Installed into $bindir:"
echo "  devdash          portable bash CLI"
echo "  devdash-ts       TypeScript CLI (needs bun/node)"
echo "  devdash-py       Python CLI"
echo "  devdash-refresh  regenerate data"
echo "  devdash-start    launch the dashboard"

if command -v go >/dev/null 2>&1; then
  (cd "$project/cli" && go build -o "$bindir/devdash-go" devdash.go)
  echo "  devdash-go       Go CLI"
else
  echo "  (go not found — skipped devdash-go)"
fi
