const state = { data: null, query: "", filter: "all", sort: "name" };

const grid = document.getElementById("grid");
const stats = document.getElementById("stats");
const empty = document.getElementById("empty");
const errorBox = document.getElementById("error");
const search = document.getElementById("search");
const sort = document.getElementById("sort");

function showError(err) {
  grid.replaceChildren();
  stats.replaceChildren();
  errorBox.hidden = false;
  errorBox.textContent = `Could not load repository data: ${err.message}. Run "devdash scan" or start the dashboard server first.`;
}

function relativeTime(iso) {
  if (!iso) return "no commits";
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return iso;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.round(days / 30)}mo ago`;
}

function safeRemote(url) {
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}

function renderStats(repos, generatedAt) {
  const dirty = repos.filter((r) => r.dirty).length;
  const branches = new Set(repos.map((r) => r.branch)).size;
  const values = [
    [repos.length, "Repositories"],
    [dirty, "Dirty"],
    [repos.length - dirty, "Clean"],
    [branches, "Branches"],
  ];
  stats.replaceChildren(...values.map(([value, label]) => {
    const box = document.createElement("div");
    box.className = "stat";
    const b = document.createElement("b");
    b.textContent = String(value);
    const span = document.createElement("span");
    span.textContent = label;
    box.append(b, span);
    return box;
  }));
  document.getElementById("subtitle").textContent =
    `Scanned ${generatedAt ? new Date(generatedAt).toLocaleString() : "just now"}`;
}

function makeCard(repo) {
  const card = document.createElement("article");
  card.className = "card";

  const heading = document.createElement("h2");
  heading.textContent = repo.name;

  const row = document.createElement("div");
  row.className = "row";
  const badge = document.createElement("span");
  badge.className = `badge ${repo.dirty ? "dirty" : "clean"}`;
  badge.textContent = repo.dirty ? `${repo.changes} change${repo.changes === 1 ? "" : "s"}` : "clean";
  const branch = document.createElement("span");
  branch.className = "tag";
  branch.textContent = `⑂ ${repo.branch}`;
  row.append(badge, branch);

  const pathRow = document.createElement("div");
  pathRow.className = "path";
  const pathText = document.createElement("span");
  pathText.textContent = repo.path;
  const copy = document.createElement("button");
  copy.className = "copy";
  copy.type = "button";
  copy.textContent = "copy";
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(repo.path);
      copy.textContent = "copied";
    } catch {
      copy.textContent = "select it";
    }
    setTimeout(() => { copy.textContent = "copy"; }, 1200);
  });
  pathRow.append(pathText, copy);

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = `Last commit ${relativeTime(repo.lastCommit)}`;

  card.append(heading, row, pathRow, meta);

  const remoteUrl = safeRemote(repo.remote || "");
  if (remoteUrl) {
    const link = document.createElement("a");
    link.className = "remote";
    link.href = remoteUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = remoteUrl.replace(/^https?:\/\//, "").replace(/\.git$/, "");
    card.append(link);
  }
  return card;
}

function render() {
  if (!state.data) return;
  const q = state.query.trim().toLowerCase();
  let repos = state.data.repos.filter((r) => {
    if (state.filter === "dirty" && !r.dirty) return false;
    if (state.filter === "clean" && r.dirty) return false;
    if (!q) return true;
    return [r.name, r.path, r.branch, r.remote].some((v) => (v || "").toLowerCase().includes(q));
  });

  repos = repos.slice().sort((a, b) => {
    if (state.sort === "recent") return (b.lastCommit || "").localeCompare(a.lastCommit || "");
    if (state.sort === "changes") return (b.changes || 0) - (a.changes || 0);
    return a.name.localeCompare(b.name);
  });

  renderStats(repos, state.data.generatedAt);
  grid.replaceChildren(...repos.map(makeCard));
  empty.hidden = repos.length > 0;
}

async function load(refresh = false) {
  errorBox.hidden = true;
  try {
    let response = null;
    if (refresh && location.protocol !== "file:") {
      try {
        const refreshed = await fetch("/api/refresh", { method: "POST" });
        if (refreshed.ok) response = refreshed;
      } catch {
        // Static hosts have no refresh API; fall back to the committed snapshot.
      }
    }
    if (!response) response = await fetch("../data/repos.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.data = await response.json();
    render();
  } catch (err) {
    showError(err);
  }
}

search.addEventListener("input", (event) => {
  state.query = event.target.value;
  render();
});

sort.addEventListener("change", (event) => {
  state.sort = event.target.value;
  render();
});

document.getElementById("filters").addEventListener("click", (event) => {
  const chip = event.target.closest("[data-filter]");
  if (!chip) return;
  state.filter = chip.dataset.filter;
  document.querySelectorAll("[data-filter]").forEach((el) => {
    el.classList.toggle("active", el === chip);
  });
  render();
});

document.getElementById("refresh").addEventListener("click", () => load(true));

load();
