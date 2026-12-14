// Local editor only. The destination is always a validated repository on github.com.
import { randomUUID } from "node:crypto";
import { readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import ids from "../assets/resource-ids.js";
import { pagesBase } from "./share.mjs";
import { publicFiles } from "./export.mjs";
import { checkedExport, existing, fail, maxFile, revision } from "./store.mjs";
import { createPublishAccess } from "./publish-access.mjs";
import { syncSite } from "./publish-sync.mjs";

const stateFile = ".homepage-publish.json";

function repositoryName(value) {
  const path = String(value || "").trim().replace(/^https:\/\/github\.com\//i, "")
    .replace(/\/$/, "").replace(/\.git$/i, "");
  if (!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?\/[a-z0-9_.-]{1,100}$/i.test(path)
      || /\/\.+$/.test(path)) fail(400, "invalid_repository");
  return path;
}

function validBranch(branch) {
  return typeof branch === "string" && !/[\s\\?#\x00-\x1f]/.test(branch)
    && !branch.includes("..") && branch.split("/").every(part => part && !part.startsWith("."));
}

export async function publishedBase() {
  try { return pagesBase((await readState())?.repository); } catch { return ""; }
}

async function readState() {
  try {
    const state = JSON.parse(await readFile(existing(stateFile), "utf8"));
    if (repositoryName(state.repository) !== state.repository || !Number.isSafeInteger(state.id)
        || !validBranch(state.branch) || (state.commit !== null && !/^[a-f0-9]{40}$/.test(state.commit))
        || !Array.isArray(state.paths) || !state.paths.every(path =>
          typeof path === "string" && (path.startsWith("assets/") || ids.validPage(path)) && !path.includes("\\") &&
          path.split("/").every(part => part && !part.startsWith(".")))) fail(409, "publish_state");
    return state;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    fail(409, "publish_state");
  }
}

async function saveState(state) {
  const temp = join(existing("."), "." + randomUUID() + ".tmp");
  try {
    await writeFile(temp, JSON.stringify(state), { flag: "wx", mode: 0o600 });
    await rename(temp, join(existing("."), stateFile));
  } catch {
    await unlink(temp).catch(() => {});
    fail(500, "publish_state_write");
  }
}

// Keep the token out of URLs, responses, logs and redirects.
function github(repository, token, send) {
  return async function request(method, path, body) {
    if (!token) fail(401, "connect_required");
    let response;
    try {
      response = await send("https://api.github.com/repos/" + repository + path, {
        method, redirect: "error", signal: AbortSignal.timeout(body ? 120000 : 20000),
        headers: {
          Accept: "application/vnd.github+json", "User-Agent": "Academic-Homepage-Studio",
          "Cache-Control": "no-cache", "Content-Type": "application/json", Authorization: "Bearer " + token
        },
        body: body ? JSON.stringify(body) : undefined
      });
    } catch {
      fail(502, "github_network");
    }
    if (response.status === 401) fail(401, "github_auth");
    if (response.status === 429 || (response.status === 403 &&
        response.headers.get("x-ratelimit-remaining") === "0")) fail(429, "github_limit");
    // A missing ref alone does not prove that the repository is empty.
    if (method === "GET" && path.startsWith("/git/ref/heads/") && [404, 409].includes(response.status)) {
      const branches = await request("GET", "/branches?per_page=1");
      if (Array.isArray(branches) && !branches.length) return null;
      fail(409, "target_changed");
    }
    if ([403, 404].includes(response.status)) fail(403, "github_permission");
    if (response.status === 409 || (response.status === 422 && ["PATCH", "PUT"].includes(method))) {
      fail(409, "remote_changed");
    }
    if (!response.ok) fail(502, "github_response");
    try { return await response.json(); } catch { fail(502, "github_response"); }
  };
}

async function destination(request, name) {
  const repo = await request("GET", "");
  if (!Number.isSafeInteger(repo.id) || repo.full_name?.toLowerCase() !== name.toLowerCase()
      || !validBranch(repo.default_branch)) fail(409, "target_changed");
  if (repo.private !== false || repo.archived || repo.disabled) fail(403, "github_public");
  if (!repo.permissions?.push) fail(403, "github_permission");
  if (repo.object_format && repo.object_format !== "sha1") fail(400, "github_format");
  return { repository: repo.full_name, id: repo.id, branch: repo.default_branch, hasPages: !!repo.has_pages };
}

function filesForUpload(data, base) {
  const files = publicFiles(data, base);
  for (const [name, contents] of files) {
    if (contents !== null) continue;
    files.set(name, async () => {
      try {
        const path = existing(name);
        const info = await stat(path);
        if (info.size > maxFile) fail(413, "too_large");
        if (!info.isFile()) fail(400, "missing_asset");
        return await readFile(path);
      } catch (error) {
        if (error.status === 413) throw error;
        fail(400, "missing_asset");
      }
    });
  }
  return files;
}

export function createPublisher({ access = createPublishAccess(), send = fetch } = {}) {
  let busy = false;
  const settings = state => ({
    mode: state ? access.mode : "none", canRemember: access.canRemember,
    repository: state?.repository || "", branch: state?.branch || "", hasPages: !!state?.hasPages
  });
  return async form => {
    if (busy) fail(409, "publish_busy");
    busy = true;
    try {
      const state = await readState();
      switch (form.get("action")) {
        case "status":
          if (state) await access.read();
          return settings(state);
        case "connect": {
          const name = repositoryName(form.get("repository"));
          const token = String(form.get("token") || "").trim();
          if (!/^github_pat_[a-zA-Z0-9_]{20,500}$/.test(token)) fail(400, "github_token");
          const target = await destination(github(name, token, send), name);
          const same = state && state.id === target.id && state.branch === target.branch;
          if (state && !same && await access.read()) fail(409, "disconnect_first");
          const next = { ...target, commit: same ? state.commit : null, paths: same ? state.paths : [] };
          await saveState(next);
          await access.save(token, form.get("remember") === "yes");
          return settings(next);
        }
        case "disconnect":
          await access.clear();
          return settings(state);
        case "publish": {
          const files = filesForUpload(checkedExport(form), pagesBase(state?.repository));
          if (!state) fail(401, "connect_required");
          // Pin both the tab's destination and GitHub's immutable repository ID.
          if (form.get("repository") !== state.repository || form.get("branch") !== state.branch) {
            fail(409, "target_changed");
          }
          const request = github(state.repository, await access.read(), send);
          const target = await destination(request, state.repository);
          if (state.id !== target.id || state.branch !== target.branch) fail(409, "target_changed");
          const checkRevision = () => {
            if (form.get("revision") !== revision()) fail(409, "conflict");
          };
          const result = await syncSite({
            files, previous: state.commit ? state : null, request, checkRevision,
            branch: target.branch, confirmedHead: form.get("confirmedHead") || undefined
          });
          if (!result.needsConfirmation && (result.commit !== state.commit || target.hasPages !== state.hasPages)) {
            const paths = [...files.keys()].filter(path => (path.startsWith("assets/") || ids.validPage(path)));
            await saveState({ ...target, commit: result.commit, paths });
          }
          return { ...settings(target), ...result };
        }
        default: fail(400, "invalid_form");
      }
    } finally {
      busy = false;
    }
  };
}
