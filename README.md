# DevDash

A fresh repository dashboard built for this Termux device. It scans a directory tree for git work trees and shows branch, dirty state, change count, last commit, and remote in a browser UI. Every layer implements the same JSON schema, so you can use whichever stack you like.

## Layout

```
devdash/
├── core/scan.sh          canonical bash scanner (JSON emitter)
├── data/repos.json       generated index
├── web/                  static dashboard (HTML/CSS/JS)
├── serve.ts              static server + POST /api/refresh
├── cli/
│   ├── devdash.sh        bash CLI
│   ├── devdash.ts        TypeScript CLI (bun/node)
│   ├── devdash.py        Python CLI
│   └── devdash.go        Go CLI
├── termux/
│   ├── start.sh          refresh + serve + open browser
│   └── refresh.sh        one-shot refresh / widget
└── system/
    ├── install.sh        install commands into $PREFIX/bin
    ├── refresh.sh        cron-friendly refresh
    └── crontab.example   sample cronie entry
```

## Quick start

```bash
cd ~/devdash

# 1. Build the index
bash core/scan.sh --out data/repos.json

# 2. Start the dashboard
bash termux/start.sh
# open http://localhost:3000/web/

# Optional: install shell commands
bash system/install.sh
devdash list
devdash stats
```

The Refresh button in the UI calls `POST /api/refresh`, which reruns the scanner and reloads the page data.

## Every stack

```bash
# bash
bash cli/devdash.sh scan --out data/repos.json
bash cli/devdash.sh list

# TypeScript / Node (bun is installed here)
bun cli/devdash.ts scan --out data/repos.json
bun cli/devdash.ts list
bun serve.ts

# Python
python cli/devdash.py scan --out data/repos.json
python cli/devdash.py list

# Go
cd cli && go run devdash.go scan --out ../data/repos.json
cd cli && go run devdash.go list
```

All four CLIs support `scan`, `list`, and `stats`. They share the same output schema and produce equivalent data.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `DEVDASH_ROOT` | `$HOME` | Directory to scan |
| `DEVDASH_DEPTH` | `2` | Maximum directory depth |
| `DEVDASH_DATA` | `~/devdash/data/repos.json` | Index file used by CLIs |
| `PORT` | `3000` | Dashboard server port |
| `DEVDASH_NOTIFY` | `0` | Set to `1` for a Termux notification on refresh |

## JSON schema

```json
{
  "generatedAt": "2026-11-21T12:00:00Z",
  "root": "/data/data/com.termux/files/home",
  "count": 6,
  "repos": [
    {
      "name": "rea",
      "path": "/data/data/com.termux/files/home/rea",
      "branch": "master",
      "dirty": false,
      "changes": 0,
      "lastCommit": "2026-11-20T10:00:00+02:00",
      "remote": "https://github.com/morluto/rea.git"
    }
  ]
}
```
