// Static dashboard server + tiny refresh API. Runs with `bun serve.ts` or `node serve.ts`.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const port = Number(process.env.PORT ?? 3000);
const dataFile = path.join(root, "data", "repos.json");
const scanScript = path.join(root, "core", "scan.sh");

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function send(res: any, status: number, body: string | Buffer, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}

const server = createServer(async (req: any, res: any) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

  if (url.pathname === "/") {
    res.writeHead(302, { Location: "/web/" });
    res.end();
    return;
  }

  if (url.pathname === "/api/repos") {
    try {
      send(res, 200, await readFile(dataFile), types[".json"]);
    } catch {
      send(res, 404, JSON.stringify({ error: "No data yet — run devdash scan" }), types[".json"]);
    }
    return;
  }

  if (url.pathname === "/api/refresh" && req.method === "POST") {
    try {
      execFileSync("bash", [scanScript, "--root", process.env.HOME ?? root, "--out", dataFile], {
        stdio: "ignore",
      });
      send(res, 200, await readFile(dataFile), types[".json"]);
    } catch (err: any) {
      send(res, 500, JSON.stringify({ error: String(err.message ?? err) }), types[".json"]);
    }
    return;
  }

  let requested: string;
  try {
    requested = decodeURIComponent(url.pathname);
  } catch {
    send(res, 400, "Bad request");
    return;
  }

  const target = path.resolve(root, `.${requested}`);
  if (target !== root && !target.startsWith(root + path.sep)) {
    send(res, 403, "Forbidden");
    return;
  }

  try {
    let info = await stat(target);
    let file = target;
    if (info.isDirectory()) {
      file = path.join(target, "index.html");
      info = await stat(file);
    }
    const ext = path.extname(file).toLowerCase();
    send(res, 200, await readFile(file), types[ext] ?? "application/octet-stream");
  } catch {
    send(res, 404, "Not found");
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`DevDash running at http://localhost:${port}/web/`);
  console.log(`Serving ${root}`);
});
