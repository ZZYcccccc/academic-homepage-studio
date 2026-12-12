import { createHash } from "node:crypto";
import { fail } from "./store.mjs";

const blobId = bytes => createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
const emptyBlob = blobId(Buffer.alloc(0));

function oid(value) {
  if (typeof value !== "string" || !/^[a-f0-9]{40}$/.test(value)) fail(502, "github_response");
  return value;
}

function checkPath(remote, path) {
  const parts = path.split("/");
  while (parts.length > 1) {
    parts.pop();
    const parent = remote.get(parts.join("/"));
    if (parent && parent.type !== "tree") fail(409, "remote_changed");
  }
  const item = remote.get(path);
  if (item && (item.type !== "blob" || item.mode !== "100644")) fail(409, "remote_changed");
  return item;
}

// Keep the old tree as the base. Only paths managed by a previous export may
// be retired. Never force-push, even if another writer races the final PATCH.
export async function syncSite({ files, previous, request, checkRevision, branch = "main", confirmedHead }) {
  const parts = branch.split("/");
  if (parts.some(part => !part || part.startsWith("."))) fail(409, "target_changed");
  const refPath = "heads/" + parts.map(encodeURIComponent).join("/");
  checkRevision();
  const ref = await request("GET", "/git/ref/" + refPath);
  let head = ref === null ? null : oid(ref?.object?.sha);
  if ((!head && previous) || (confirmedHead && confirmedHead !== head)) fail(409, "remote_changed");

  // Resolve all disk-backed files before the first write. Keep only digests
  // in memory and recheck the bytes immediately before uploading each file.
  const read = path => typeof files.get(path) === "function" ? files.get(path)() : files.get(path);
  const hashes = new Map();
  for (const path of files.keys()) hashes.set(path, blobId(await read(path)));
  async function content(path) {
    const bytes = await read(path);
    if (blobId(bytes) !== hashes.get(path)) fail(409, "conflict");
    checkRevision();
    return bytes.toString("base64");
  }

  // GitHub's Git Data API needs an existing commit. Only a verified empty
  // repository reaches this branch. Omitting branch creates the default ref.
  let seed;
  if (!head) {
    seed = ["LICENSE", "index.html", "style.css", "site.js"].find(path =>
      hashes.has(path) && hashes.get(path) !== emptyBlob);
    if (!seed) fail(400, "missing_asset");
    const created = await request("PUT", "/contents/" + seed, {
      message: "Initialize academic homepage", content: await content(seed)
    });
    head = oid(created?.commit?.sha);
  }

  const tree = await request("GET", "/git/trees/" + head + "?recursive=1");
  if (tree?.truncated || !Array.isArray(tree?.tree)) fail(409, "incomplete_tree");
  const remote = new Map(tree.tree.map(item => [item.path, item]));
  if (seed && remote.get(seed)?.sha !== hashes.get(seed)) fail(502, "github_response");
  const changes = [];
  const conflicts = [];
  for (const [path, sha] of hashes) {
    const item = checkPath(remote, path);
    if (item?.sha === sha) continue;
    if (item && !previous && !confirmedHead) conflicts.push(path);
    changes.push({ path, sha, type: "blob", mode: "100644" });
  }
  for (const path of previous?.paths ?? []) {
    if (files.has(path) || !remote.has(path)) continue;
    checkPath(remote, path);
    changes.push({ path, sha: null, type: "blob", mode: "100644" });
  }
  checkRevision();
  if (conflicts.length) {
    return { needsConfirmation: true, head, paths: conflicts.slice(0, 8), count: conflicts.length };
  }
  const changed = changes.length + (seed ? 1 : 0);
  if (!changes.length) return { commit: head, changed };
  if (previous && head !== previous.commit) fail(409, "remote_changed");

  // Some API responses echo the requested commit instead of its tree ID.
  const base = oid(tree.sha === head
    ? (await request("GET", "/git/commits/" + head)).tree?.sha : tree.sha);
  for (const change of changes) {
    if (!change.sha) continue;
    const blob = await request("POST", "/git/blobs", {
      encoding: "base64", content: await content(change.path)
    });
    if (blob.sha !== change.sha) fail(502, "github_response");
  }
  const next = await request("POST", "/git/trees", { base_tree: base, tree: changes });
  const commit = await request("POST", "/git/commits", {
    message: "Update academic homepage", parents: [head], tree: oid(next.sha)
  });
  const sha = oid(commit.sha);
  checkRevision();
  const updated = await request("PATCH", "/git/refs/" + refPath, { sha, force: false });
  if (updated?.object?.sha !== sha) fail(502, "github_response");
  return { commit: sha, changed };
}
