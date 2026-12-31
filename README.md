<div align="center">

# 📊 DevDash

### *Your local repos. One dashboard. Zero cloud.*

**A fast, local repository dashboard for your machine** — scans git work trees, builds a tiny JSON index, and shows everything in a clean dark web UI.  
Built and tested on **Termux/Android** · works anywhere you have `git` + a shell.

[![Local Only](https://img.shields.io/badge/Runs-100%25_Local-16A36A?style=for-the-badge)](#-what-it-can-do)
[![No Database](https://img.shields.io/badge/Database-None-071B49?style=for-the-badge)](#-what-it-can-do)
[![Bash](https://img.shields.io/badge/Bash-4EAA25?style=for-the-badge&logo=gnubash&logoColor=white)](#-command-line-tools)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#-command-line-tools)
[![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](#-command-line-tools)
[![Go](https://img.shields.io/badge/Go-00ADD8?style=for-the-badge&logo=go&logoColor=white)](#-command-line-tools)

<br/>

> 🧭 **Scan** · 📇 **Index** · 🖥️ **Dashboard** · ⌨️ **4 CLIs** · 📱 **Termux-ready**

</div>

---

## ✨ What It Can Do

DevDash recursively finds git work trees under a chosen root, records useful state for each one, writes a small JSON index, and presents it in a browser UI. The same index can be consumed from the command line in four stacks: **bash, TypeScript/Node, Python, and Go**.

Everything runs locally. **No external service or database is required** — only `git`, a shell, and the runtime of whichever CLI you choose.

<table>
  <tr>
    <td align="center">🔎<br/><b>Scan</b><br/><sub>Finds git repos fast</sub></td>
    <td align="center">📦<br/><b>Index</b><br/><sub>One shared JSON file</sub></td>
    <td align="center">🌑<br/><b>Dashboard</b><br/><sub>Dark, responsive UI</sub></td>
    <td align="center">⌨️<br/><b>4 CLIs</b><br/><sub>bash · ts · py · go</sub></td>
    <td align="center">🤖<br/><b>Termux</b><br/><sub>Android-friendly</sub></td>
  </tr>
</table>

---

## 🔎 Repository Scanning

- 📂 Recursively finds git work trees under a chosen root directory (default: `$HOME`, depth `2`).
- ✅ Validates each candidate with `git rev-parse --is-inside-work-tree`, so stray `.git` files or broken directories are ignored.
- 🚫 Skips noisy directories such as `node_modules`, `.cache`, and Go module caches.
- 🧾 Collects for every repository:

| Field | What it captures |
|---|---|
| `name` / `path` | Repo name and full filesystem path |
| `branch` | Current branch (`?` when HEAD is unavailable) |
| `dirty` / `changes` | Dirty boolean + change count from `git status --porcelain` |
| `lastCommit` | Timestamp from `git log -1 --format=%cI` |
| `remote` | Origin URL |

- 🧱 Emits a stable JSON document (see [JSON schema](#-json-schema)) that every layer shares.
- ⚙️ Configurable scan root and depth via flags or environment variables.

---

## 🖥️ Web Dashboard

- 📈 **Summary cards:** total repositories, dirty count, clean count, and number of distinct branches.
- 🔍 **Live search** across repository name, path, branch, and remote URL.
- 🏷️ **Filter chips:** `All` / `Dirty` / `Clean`.
- ↕️ **Sorting** by name, most recent commit, or number of changes.
- 🪪 **One card per repository** with:
  - dirty/clean badge showing change count
  - branch tag
  - full path with a one-click **copy** button
  - relative last-commit time ("3h ago", "2d ago", …)
  - clickable remote link when the remote is an HTTP(S) URL
- 🔄 **Refresh** button that reruns the scanner server-side and reloads the view.
- 🫙 Empty state and explicit error state when data is missing.
- 📱 Responsive dark theme (works on phone and desktop widths).
- 🛡️ Safe DOM rendering (text via `textContent`, no HTML injection from repo data).

---

## 🌐 Local Server

- Serves the dashboard and any static file under the project directory.
- `GET /` → redirects to `/web/`
- `GET /api/repos` → returns the current index as JSON
- `POST /api/refresh` → rescans and returns the fresh index
- Correct MIME types for HTML, CSS, JS, JSON and SVG.
- Path-traversal protection and `Cache-Control: no-store` so the UI always shows current data.
- Runs with `bun serve.ts` or `node serve.ts`.

---

## ⌨️ Command-line Tools

| Command | What it does |
|---|---|
| `scan` | Write JSON to a file or stdout |
| `list` | Compact aligned table of repositories |
| `stats` | Repository / dirty / clean totals |

- 🐚 **Bash CLI** also supports `path <name>` (print a repo path) and `open <name>` (start a shell inside a repo).
- 🧩 All CLIs can fall back to scanning directly when the index file does not exist.
- 🔗 Installed as `devdash`, `devdash-ts`, `devdash-py`, and `devdash-go` by `system/install.sh`.

---

## 📱 Termux / Android Integration

- `devdash-start` refreshes the index, starts the server, and calls `termux-open-url` to open the dashboard in a browser when available.
- Falls back to `python -m http.server` if `bun` is missing (static view works; the Refresh button needs the Node/Bun server).
- `devdash-refresh` is a one-shot index refresh suitable for a Termux widget or Tasker shortcut.
- Optional Termux notification on refresh (`DEVDASH_NOTIFY=1`) when `termux-notification` is installed.

---

## ⚙️ System Automation

- `system/install.sh` links the CLIs into `$PREFIX/bin` (or `~/.local/bin`) and builds the Go binary.
- `system/refresh.sh` is cron-friendly and logs cleanly to stdout/stderr.
- `system/crontab.example` shows a 15-minute cronie schedule.

---

## 🗂️ Project Structure

```text
devdash/
├── .gitignore
├── README.md
├── core/
│   └── scan.sh              # canonical bash scanner / JSON emitter
├── data/
│   ├── .gitkeep
│   └── repos.json           # generated index (committed Pages snapshot)
├── logs/
│   └── .gitkeep
├── web/
│   ├── index.html           # dashboard markup
│   ├── styles.css           # responsive dark theme
│   └── app.js               # rendering, filtering, sorting, refresh
├── serve.ts                 # static server + refresh API
├── cli/
│   ├── devdash.sh           # bash CLI
│   ├── devdash.ts           # TypeScript CLI (bun / node)
│   ├── devdash.py           # Python CLI
│   ├── devdash.go           # Go CLI
│   └── go.mod
├── termux/
│   ├── start.sh             # refresh + serve + open browser
│   └── refresh.sh           # one-shot refresh / widget entry point
└── system/
    ├── install.sh           # install commands into PATH
    ├── refresh.sh           # cron-friendly refresh
    └── crontab.example      # sample cronie schedule
```

---

## 🚀 Quick Start

```bash
cd ~/devdash

# 1) Build the index
bash core/scan.sh --out data/repos.json

# 2) Start the dashboard (http://localhost:3000/web/)
bash termux/start.sh

# 3) Optional: install the commands into $PREFIX/bin
bash system/install.sh
devdash list
```

---

## 🧾 JSON Schema

The scanner emits a stable document shared by the web UI and every CLI (fields per repo: `name`, `path`, `branch`, `dirty`, `changes`, `lastCommit`, `remote`). The index file lives at `data/repos.json`.

---

<div align="center">

**Built for people who keep their work local.** 🛠️

<sub>DevDash · local-first · no cloud · no database · just git</sub>

</div>
