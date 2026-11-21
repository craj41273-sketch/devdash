#!/usr/bin/env bash
# Portable bash CLI. Uses the shared shell scanner; needs only bash, git and coreutils.
set -euo pipefail

self="${BASH_SOURCE[0]}"
while [[ -L "$self" ]]; do
  target="$(readlink "$self")"
  if [[ "$target" == /* ]]; then self="$target"; else self="$(dirname "$self")/$target"; fi
done
here="$(cd "$(dirname "$self")/.." && pwd)"
data="${DEVDASH_DATA:-$here/data/repos.json}"
root="${DEVDASH_ROOT:-$HOME}"
depth="${DEVDASH_DEPTH:-2}"

usage() {
  cat <<'USAGE'
DevDash — repository dashboard

Usage: devdash <command> [options]

Commands:
  scan [--root DIR] [--depth N] [--out FILE]
                       Scan for git repos and write JSON (default: stdout)
  list                 Print a compact table of scanned repos
  stats                Print totals
  path <name>          Print the path of one repo
  open <name>          Start a shell inside a repo
  help                 Show this message

Environment: DEVDASH_ROOT, DEVDASH_DEPTH, DEVDASH_DATA
USAGE
}

ensure_data() {
  if [[ ! -f "$data" ]]; then
    bash "$here/core/scan.sh" --root "$root" --depth "$depth" --out "$data" >/dev/null
  fi
}

find_path() {
  ensure_data
  local match
  match="$(awk -F'"' -v n="$1" '$4 == n { print $8; exit }' "$data")"
  [[ -n "$match" ]] || { printf 'No repository named %s\n' "$1" >&2; return 1; }
  printf '%s' "$match"
}

cmd="${1:-help}"
if (( $# > 0 )); then shift; fi

case "$cmd" in
  scan)
    exec bash "$here/core/scan.sh" --root "$root" --depth "$depth" "$@"
    ;;
  list)
    ensure_data
    printf '%-24s %-12s %-8s %s\n' NAME BRANCH STATE PATH
    awk -F'"' '
      /"name":/ {
        state = ($15 ~ /true/) ? "dirty" : "clean";
        printf "%-24.24s %-12.12s %-8s %s\n", $4, $12, state, $8;
      }' "$data"
    ;;
  stats)
    ensure_data
    awk -F'"' '
      /"dirty":/ {
        if ($15 ~ /true/) dirty++; else clean++;
      }
      END {
        printf "repositories: %d\ndirty:         %d\nclean:         %d\n", dirty + clean, dirty, clean;
      }' "$data"
    ;;
  path)
    [[ -n "${1:-}" ]] || { printf 'path needs a repository name\n' >&2; exit 2; }
    find_path "$1"; printf '\n'
    ;;
  open)
    [[ -n "${1:-}" ]] || { printf 'open needs a repository name\n' >&2; exit 2; }
    target="$(find_path "$1")"
    cd "$target"
    exec "${SHELL:-bash}"
    ;;
  -h|--help|help) usage ;;
  *)
    printf 'Unknown command: %s\n\n' "$cmd" >&2
    usage >&2
    exit 2
    ;;
esac
