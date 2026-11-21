#!/usr/bin/env python3
"""Python implementation of the DevDash CLI, with an independent repo scanner."""
import argparse
import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
DATA_FILE = Path(os.environ.get("DEVDASH_DATA", HERE / "data" / "repos.json"))
ROOT_DEFAULT = os.environ.get("DEVDASH_ROOT", str(Path.home()))
DEPTH_DEFAULT = int(os.environ.get("DEVDASH_DEPTH", "2"))


def git(repo, *args):
    try:
        result = subprocess.run(
            ["git", "-C", str(repo), *args],
            capture_output=True, text=True, check=True,
        )
        return result.stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return ""


def scan(root, depth):
    root_path = Path(root).resolve()
    found = []

    for current, dirs, _ in os.walk(root_path):
        level = len(Path(current).relative_to(root_path).parts)
        if level >= depth:
            dirs[:] = []
            continue
        has_git = ".git" in dirs
        dirs[:] = sorted(
            d for d in dirs
            if (not d.startswith(".") or d == ".git") and d != "node_modules"
        )
        if not has_git:
            continue
        dirs[:] = [d for d in dirs if d != ".git"]
        if git(current, "rev-parse", "--is-inside-work-tree") != "true":
            continue

        status = git(current, "status", "--porcelain")
        found.append({
            "name": Path(current).name,
            "path": str(current),
            "branch": git(current, "rev-parse", "--abbrev-ref", "HEAD") or "?",
            "dirty": bool(status),
            "changes": len(status.splitlines()) if status else 0,
            "lastCommit": git(current, "log", "-1", "--format=%cI"),
            "remote": git(current, "remote", "get-url", "origin"),
        })

    found.sort(key=lambda repo: repo["path"])
    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "root": str(root_path),
        "count": len(found),
        "repos": found,
    }


def load():
    if DATA_FILE.exists():
        return json.loads(DATA_FILE.read_text())
    data = scan(ROOT_DEFAULT, DEPTH_DEFAULT)
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    DATA_FILE.write_text(json.dumps(data, indent=2))
    return data


def main():
    parser = argparse.ArgumentParser(description="DevDash — repository dashboard")
    sub = parser.add_subparsers(dest="command", required=True)

    p_scan = sub.add_parser("scan", help="write repository JSON")
    p_scan.add_argument("--root", default=ROOT_DEFAULT)
    p_scan.add_argument("--depth", type=int, default=DEPTH_DEFAULT)
    p_scan.add_argument("--out", default="")

    sub.add_parser("list", help="print a compact table")
    sub.add_parser("stats", help="print totals")

    args = parser.parse_args()

    if args.command == "scan":
        data = scan(args.root, args.depth)
        payload = json.dumps(data, indent=2) + "\n"
        if args.out:
            out = Path(args.out)
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(payload)
            print(f"Wrote {data['count']} repos to {out}")
        else:
            print(payload, end="")
    elif args.command == "list":
        repos = load()["repos"]
        print(f"{'NAME':<24} {'BRANCH':<12} {'STATE':<8} PATH")
        for repo in repos:
            state = "dirty" if repo["dirty"] else "clean"
            print(f"{repo['name'][:24]:<24} {repo['branch'][:12]:<12} {state:<8} {repo['path']}")
    elif args.command == "stats":
        repos = load()["repos"]
        dirty = sum(1 for repo in repos if repo["dirty"])
        print(f"repositories: {len(repos)}\ndirty:         {dirty}\nclean:         {len(repos) - dirty}")


if __name__ == "__main__":
    main()
