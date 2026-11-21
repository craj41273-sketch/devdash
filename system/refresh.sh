#!/usr/bin/env bash
# Cron-friendly refresh: regenerate data/repos.json without starting a server.
set -euo pipefail

project="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
exec bash "$project/termux/refresh.sh"
