#!/usr/bin/env bun
// TypeScript / Node implementation. Runs with `bun cli/devdash.ts` or `node cli/devdash.ts`.
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

type Repo = {
  name: string;
  path: string;
  branch: string;
  dirty: boolean;
  changes: number;
  lastCommit: string;
  remote: string;
};
type Data = { generatedAt: string; root: string; count: number; repos: Repo[] };

const here = path.resolve(path.dirname(realpathSync(new URL(import.meta.url).pathname)), "..");
const dataFile = process.env.DEVDASH_DATA ?? path.join(here, "data", "repos.json");
const rootDefault = process.env.DEVDASH_ROOT ?? process.env.HOME ?? ".";
const depthDefault = Number(process.env.DEVDASH_DEPTH ?? 2);

function git(repo: string, ...args: string[]): string {
  try {
    return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

function scan(root: string, depth: number): Data {
  const found: Repo[] = [];

  function walk(dir: string, level: number): void {
    if (level >= depth) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      if (entry.name === ".git") {
        if (git(full.replace(/\/\.git$/, ""), "rev-parse", "--is-inside-work-tree") !== "true") continue;
        const repo = path.dirname(full);
        const status = git(repo, "status", "--porcelain");
        found.push({
          name: path.basename(repo),
          path: repo,
          branch: git(repo, "rev-parse", "--abbrev-ref", "HEAD") || "?",
          dirty: status.length > 0,
          changes: status ? status.split("\n").length : 0,
          lastCommit: git(repo, "log", "-1", "--format=%cI"),
          remote: git(repo, "remote", "get-url", "origin"),
        });
        continue;
      }
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      walk(full, level + 1);
    }
  }

  walk(path.resolve(root), 0);
  found.sort((a, b) => a.path.localeCompare(b.path));
  return { generatedAt: new Date().toISOString(), root, count: found.length, repos: found };
}

function load(): Data {
  if (existsSync(dataFile)) return JSON.parse(readFileSync(dataFile, "utf8")) as Data;
  const data = scan(rootDefault, depthDefault);
  mkdirSync(path.dirname(dataFile), { recursive: true });
  writeFileSync(dataFile, JSON.stringify(data, null, 2));
  return data;
}

function option(name: string, fallback: string): string {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}

const [command, ...args] = process.argv.slice(2);

switch (command) {
  case "scan": {
    const data = scan(option("root", rootDefault), Number(option("depth", String(depthDefault))));
    const out = option("out", "");
    const json = JSON.stringify(data, null, 2) + "\n";
    if (out) {
      mkdirSync(path.dirname(out), { recursive: true });
      writeFileSync(out, json);
      console.error(`Wrote ${data.count} repos to ${out}`);
    } else {
      process.stdout.write(json);
    }
    break;
  }
  case "list": {
    const { repos } = load();
    console.log("NAME".padEnd(24), "BRANCH".padEnd(12), "STATE".padEnd(8), "PATH");
    for (const repo of repos) {
      console.log(
        repo.name.slice(0, 24).padEnd(24),
        repo.branch.slice(0, 12).padEnd(12),
        (repo.dirty ? "dirty" : "clean").padEnd(8),
        repo.path,
      );
    }
    break;
  }
  case "stats": {
    const { repos } = load();
    const dirty = repos.filter((r) => r.dirty).length;
    console.log(`repositories: ${repos.length}\ndirty:         ${dirty}\nclean:         ${repos.length - dirty}`);
    break;
  }
  default:
    console.log(`Usage: devdash.ts <scan|list|stats> [--root DIR] [--depth N] [--out FILE]`);
}
