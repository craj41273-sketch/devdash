# DevDash

DevDash is a repository dashboard for a local machine (built and tested on Termux/Android). It scans a directory tree for git work trees, records useful state about each one, writes a small JSON index, and presents it in a browser UI. The same index can be consumed from the command line in four different stacks: **bash, TypeScript/Node, Python, and Go**.

Everything runs locally. No external service or database is required — only `git`, a shell, and the runtime of whichever CLI you choose.

GitHub: https://github.com/craj41273-sketch/devdash

---

## What it can do

### Repository scanning
- Recursively finds git work trees under a chosen root directory (default: `$HOME`, depth 2).
- Validates each candidate with `git rev-parse --is-inside-work-tree`, so stray `.git` files or broken directories are ignored.
- Skips noisy directories such as `node_modules`, `.cache`, and Go module caches.
- Collects for every repository:
  - `name` and full `path`
  - current `branch` (`?` when HEAD is unavailable)
  - `dirty` boolean and number of `changes` from `git status --porcelain`
  - `lastCommit` timestamp from `git log -1 --format=%cI`
  - `remote` URL from `origin`
- Emits a stable JSON document (see [JSON schema](#json-schema)) that every layer shares.
- Configurable scan root and depth via flags or environment variables.

### Web dashboard
- Summary cards: total repositories, dirty count, clean count, and number of distinct branches.
- Live search across repository name, path, branch, and remote URL.
- Filter chips: **All / Dirty / Clean**.
- Sorting by **name**, **most recent commit**, or **number of changes**.
- One card per repository with:
  - dirty/clean badge showing change count
  - branch tag
  - full path with a one-click **copy** button
  - relative last-commit time ("3h ago", "2d ago", …)
  - clickable remote link when the remote is an HTTP(S) URL
- **Refresh** button that reruns the scanner server-side and reloads the view.
- Empty state and explicit error state when data is missing.
- Responsive dark theme (works on phone and desktop widths).
- Safe DOM rendering (text via `textContent`, no HTML injection from repo data).

### Local server
- Serves the dashboard and any static file under the project directory.
- `GET /` redirects to `/web/`.
- `GET /api/repos` returns the current index as JSON.
- `POST /api/refresh` rescans and returns the fresh index.
- Correct MIME types for HTML, CSS, JS, JSON and SVG.
- Path-traversal protection and `Cache-Control: no-store` so the UI always shows current data.
- Runs with `bun serve.ts` or `node serve.ts`.

### Command-line tools
- `scan` — write JSON to a file or stdout.
- `list` — compact aligned table of repositories.
- `stats` — repository / dirty / clean totals.
- Bash CLI additionally supports `path <name>` (print a repo path) and `open <name>` (start a shell inside a repo).
- All CLIs can fall back to scanning directly when the index file does not exist.
- Installed as `devdash`, `devdash-ts`, `devdash-py`, and `devdash-go` by `system/install.sh`.

### Termux / Android integration
- `devdash-start` refreshes the index, starts the server, and calls `termux-open-url` to open the dashboard in a browser when available.
- Falls back to `python -m http.server` if `bun` is missing (static view works; the Refresh button needs the Node/Bun server).
- `devdash-refresh` is a one-shot index refresh suitable for a Termux widget or Tasker shortcut.
- Optional Termux notification on refresh (`DEVDASH_NOTIFY=1`) when `termux-notification` is installed.

### System automation
- `system/install.sh` links the CLIs into `$PREFIX/bin` (or `~/.local/bin`) and builds the Go binary.
- `system/refresh.sh` is cron-friendly and logs cleanly to stdout/stderr.
- `system/crontab.example` shows a 15-minute cronie schedule.

---

## Project structure

```
devdash/
├── .gitignore
├── README.md
├── core/
│   └── scan.sh              canonical bash scanner / JSON emitter
├── data/
│   ├── .gitkeep
│   └── repos.json           generated index (committed Pages snapshot)
├── logs/
│   └── .gitkeep
├── web/
│   ├── index.html           dashboard markup
│   ├── styles.css           responsive dark theme
│   └── app.js               rendering, filtering, sorting, refresh
├── serve.ts                 static server + refresh API
├── cli/
│   ├── devdash.sh           bash CLI
│   ├── devdash.ts           TypeScript CLI (bun / node)
│   ├── devdash.py           Python CLI
│   ├── devdash.go           Go CLI
│   └── go.mod
├── termux/
│   ├── start.sh             refresh + serve + open browser
│   └── refresh.sh           one-shot refresh / widget entry point
└── system/
    ├── install.sh           install commands into PATH
    ├── refresh.sh           cron-friendly refresh
    └── crontab.example      sample cronie schedule
```

---

## Quick start

```bash
cd ~/devdash

# Build the index
bash core/scan.sh --out data/repos.json

# Start the dashboard (http://localhost:3000/web/)
bash termux/start.sh

# Optional: install the commands into $PREFIX/bin
bash system/install.sh
devdash list
devdash stats
```

Portable one-liner without installing anything:

```bash
cd ~/devdash && bun serve.ts
```

Then open <http://localhost:3000/web/>.

---

## GitHub Pages

Live site: https://craj41273-sketch.github.io/devdash/

The repo root has an `index.html` that redirects to `/web/`. `.github/workflows/static.yml` publishes the whole repository on every push to `main`.

Pages is static, so it cannot run the scanner. `data/repos.json` is committed as a snapshot and the Refresh button simply reloads it when `/api/refresh` is unavailable. To update the snapshot, run `devdash-refresh`, then commit `data/repos.json`.

---

## Using the web dashboard

| Control | What it does |
| --- | --- |
| Search box | Filters by name, path, branch, or remote (case-insensitive) |
| All / Dirty / Clean chips | Filters by working-tree state |
| Sort select | Name, recent commit, or change count |
| Copy button | Copies the repository path to the clipboard |
| Remote link | Opens the `origin` URL in a new tab |
| Refresh button | `POST /api/refresh`, then reloads the index |

HTTP endpoints exposed by `serve.ts`:

| Endpoint | Method | Result |
| --- | --- | --- |
| `/` | GET | Redirect to `/web/` |
| `/web/` | GET | Dashboard HTML |
| `/api/repos` | GET | Current `data/repos.json` |
| `/api/refresh` | POST | Rescan, then return the new JSON |

For a fully working UI, use the server; opening `web/index.html` directly with `file://` may block the `fetch()` calls in some browsers.

### Developer links

The dashboard footer includes a curated links section:

| Link | URL |
| --- | --- |
| Free for Developers | https://free-for.dev |
| free-for-dev source | https://github.com/ripienaar/free-for-dev |
| DevDash on GitHub | https://github.com/craj41273-sketch/devdash |

---

## CLI reference

### `devdash` — bash (portable)

```bash
devdash scan [--root DIR] [--depth N] [--out FILE]
devdash list
devdash stats
devdash path <name>
devdash open <name>
devdash help
```

| Command | Description |
| --- | --- |
| `scan` | Runs `core/scan.sh`. With no `--out`, prints JSON to stdout. |
| `list` | Prints `NAME`, `BRANCH`, `STATE`, `PATH` columns from the index. |
| `stats` | Prints repository, dirty, and clean totals. |
| `path <name>` | Prints the full path of a named repository. |
| `open <name>` | `cd`s into the repository and starts `$SHELL` (a nested shell). |
| `help` | Prints usage. |

Requires only `bash`, `git`, and coreutils.

### `devdash-ts` — TypeScript / Node

```bash
devdash-ts scan [--root DIR] [--depth N] [--out FILE]
devdash-ts list
devdash-ts stats
```

Runs with `bun` (the launcher shebang) or `node cli/devdash.ts`. Its scanner uses `node:fs` and `git` subprocesses; it does not call the shell script.

### `devdash-py` — Python

```bash
devdash-py scan [--root DIR] [--depth N] [--out FILE]
devdash-py list
devdash-py stats
```

Uses `argparse`, `os.walk`, `pathlib`, and `subprocess`. Independent implementation of the same schema.

### `devdash-go` — Go

```bash
devdash-go scan [-root DIR] [-depth N] [-out FILE]
devdash-go list [-data FILE]
devdash-go stats [-data FILE]
```

Built by `system/install.sh`, or run from source with `cd cli && go run devdash.go ...`. Uses `os.ReadDir`, `encoding/json`, and `os/exec`.

> All four implementations produce equivalent data and report the same totals. `--depth N` means the `.git` marker may be at most `N` path components below the scan root.

---

## Configuration

| Variable | Default | Used by | Meaning |
| --- | --- | --- | --- |
| `DEVDASH_ROOT` | `$HOME` | all CLIs, launcher | Directory to scan |
| `DEVDASH_DEPTH` | `2` | all CLIs, launcher | Maximum scan depth |
| `DEVDASH_DATA` | `~/devdash/data/repos.json` | CLIs | Index file to read/write |
| `PORT` | `3000` | `serve.ts`, `termux/start.sh` | HTTP port |
| `DEVDASH_NOTIFY` | `0` | `termux/refresh.sh` | Set to `1` to send a Termux notification |
| `PREFIX` | `~/.local` | `system/install.sh` | Where command symlinks/binaries are installed |

---

## JSON schema

```json
{
  "generatedAt": "2026-11-21T15:52:09Z",
  "root": "/data/data/com.termux/files/home",
  "count": 6,
  "repos": [
    {
      "name": "rea",
      "path": "/data/data/com.termux/files/home/rea",
      "branch": "main",
      "dirty": false,
      "changes": 0,
      "lastCommit": "2026-11-21T10:31:17-05:00",
      "remote": "https://github.com/morluto/rea.git"
    }
  ]
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `generatedAt` | string | UTC timestamp of the scan |
| `root` | string | Directory that was scanned |
| `count` | number | Number of repositories found |
| `repos[].name` | string | Repository directory name |
| `repos[].path` | string | Absolute path to the work tree |
| `repos[].branch` | string | Current branch, or `?` |
| `repos[].dirty` | boolean | Whether `git status --porcelain` returned anything |
| `repos[].changes` | number | Number of porcelain status lines |
| `repos[].lastCommit` | string | Author date of the latest commit (ISO 8601) |
| `repos[].remote` | string | `origin` URL, or empty |

The file is rewritten on every scan, so other tools can simply read `data/repos.json` or call `GET /api/repos`:

```bash
curl -s http://localhost:3000/api/repos | grep '"name"'
```

---

## Automation examples

Refresh the index every 15 minutes with cronie:

```bash
crontab ~/devdash/system/crontab.example
```

Add a Termux widget shortcut pointing to:

```bash
/data/data/com.termux/files/home/devdash/termux/refresh.sh
```

Run a scan over a different directory without touching the default index:

```bash
bash ~/devdash/core/scan.sh --root ~/projects --depth 3 --out ~/projects-index.json
```

---

## Development and checks

```bash
# Syntax / static checks
bash -n core/scan.sh cli/devdash.sh termux/*.sh system/*.sh
python -m py_compile cli/devdash.py
(cd cli && go vet ./...)

# Compare implementations
bun cli/devdash.ts scan --out /tmp/ts.json
python cli/devdash.py scan --out /tmp/py.json
(cd cli && go run devdash.go scan --out /tmp/go.json)
```

When changing the schema, update all five places: `core/scan.sh`, `cli/devdash.ts`, `cli/devdash.py`, `cli/devdash.go`, and `web/app.js`.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Dashboard says "Could not load repository data" | Run `devdash-refresh` or start the server with `bun serve.ts`; check that `data/repos.json` exists. |
| Refresh button does nothing | Start with `bun serve.ts`; `python -m http.server` has no `/api/refresh` endpoint. |
| A repository is missing | Increase `DEVDASH_DEPTH` (for example `3`) or point `DEVDASH_ROOT` at its parent. |
| `devdash` says "No repository named …" | Use `devdash list` to see the exact name; names are directory basenames. |
| Go/Python command not found | Install them with `pkg install golang python`, then rerun `system/install.sh`. |
| Port already in use | Set a different port: `PORT=3456 devdash-start`. |
