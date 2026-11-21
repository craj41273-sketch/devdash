#!/usr/bin/env bash
# Shared repo scanner. Emits the JSON schema used by the dashboard and every CLI.
set -euo pipefail

root="$HOME"
depth=2
out=""

usage() {
  cat <<'USAGE'
Usage: scan.sh [--root DIR] [--depth N] [--out FILE]

Defaults: root=$HOME, depth=2, output=stdout
USAGE
}

while (( $# > 0 )); do
  case "$1" in
    --root)  root="${2:?--root needs a value}"; shift 2 ;;
    --depth) depth="${2:?--depth needs a value}"; shift 2 ;;
    --out)   out="${2:?--out needs a value}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) printf 'Unknown argument: %s\n' "$1" >&2; exit 2 ;;
  esac
done

[[ -d "$root" ]] || { printf 'Not a directory: %s\n' "$root" >&2; exit 2; }
[[ "$depth" =~ ^[0-9]+$ ]] || { printf 'Invalid depth: %s\n' "$depth" >&2; exit 2; }

json_escape() {
  local s="${1-}"
  s="${s//\\/\\\\}"
  s="${s//\"/\\\"}"
  s="${s//$'\n'/\\n}"
  s="${s//$'\r'/\\r}"
  s="${s//$'\t'/\\t}"
  printf '%s' "$s"
}

records=()

while IFS= read -r gitpath; do
  [[ -n "$gitpath" ]] || continue
  repo="${gitpath%/.git}"
  [[ -d "$repo" ]] || continue
  case "$repo" in
    */node_modules/*|*/.cache/*|*/go/pkg/mod/*) continue ;;
  esac
  git -C "$repo" rev-parse --is-inside-work-tree >/dev/null 2>&1 || continue

  name="$(basename "$repo")"
  branch="$(git -C "$repo" rev-parse --abbrev-ref HEAD 2>/dev/null || printf '?')"
  status="$(git -C "$repo" status --porcelain 2>/dev/null || true)"
  if [[ -n "$status" ]]; then
    dirty=true
    changes="$(printf '%s\n' "$status" | wc -l | tr -d ' ')"
  else
    dirty=false
    changes=0
  fi
  last="$(git -C "$repo" log -1 --format=%cI 2>/dev/null || true)"
  remote="$(git -C "$repo" remote get-url origin 2>/dev/null || true)"

  records+=("    {\"name\": \"$(json_escape "$name")\", \"path\": \"$(json_escape "$repo")\", \"branch\": \"$(json_escape "$branch")\", \"dirty\": $dirty, \"changes\": $changes, \"lastCommit\": \"$(json_escape "$last")\", \"remote\": \"$(json_escape "$remote")\"}")
done < <(find "$root" -maxdepth "$depth" -name .git -print 2>/dev/null | sort)

count="${#records[@]}"

emit() {
  printf '{\n'
  printf '  "generatedAt": "%s",\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  printf '  "root": "%s",\n' "$(json_escape "$root")"
  printf '  "count": %d,\n' "$count"
  printf '  "repos": [\n'
  local i
  for i in "${!records[@]}"; do
    if (( i < count - 1 )); then
      printf '%s,\n' "${records[$i]}"
    else
      printf '%s\n' "${records[$i]}"
    fi
  done
  printf '  ]\n}\n'
}

if [[ -n "$out" ]]; then
  mkdir -p "$(dirname "$out")"
  emit > "$out"
  printf 'Wrote %d repos to %s\n' "$count" "$out" >&2
else
  emit
fi
