import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { syncSite } from "../tools/publish-sync.mjs";

const head = "a".repeat(40);
const base = "b".repeat(40);
const nextTree = "c".repeat(40);
const nextHead = "d".repeat(40);
const blobId = bytes => createHash("sha1")
  .update("blob " + bytes.length + "\0").update(bytes).digest("hex");

// In-memory Git Data API. No local project content, credentials or network.
function fixture() {
  const files = new Map([
    ["index.html", Buffer.from("<title>主页</title>")],
    [".nojekyll", Buffer.alloc(0)],
    ["assets/old.pdf", Buffer.from("retired")]
  ]);
  const tree = [...files, ["CNAME", Buffer.from("site.example.org")]].map(([path, bytes]) =>
    ({ path, mode: "100644", type: "blob", sha: blobId(bytes) }));
  const previous = { commit: head, paths: ["assets/old.pdf"] };
  const writes = [];
  const request = async (method, path, body) => {
    if (method !== "GET") writes.push({ method, path, body });
    switch (method + " " + path) {
      case "GET /git/ref/heads/main": return { object: { sha: head } };
      case "GET /git/trees/" + head + "?recursive=1": return { sha: base, tree, truncated: false };
      case "POST /git/blobs":
        assert.equal(body.encoding, "base64");
        return { sha: blobId(Buffer.from(body.content, "base64")) };
      case "POST /git/trees": return { sha: nextTree };
      case "POST /git/commits": return { sha: nextHead };
      case "PATCH /git/refs/heads/main": return { object: { sha: nextHead } };
      default: assert.fail("Unexpected request " + method + " " + path);
    }
  };
  const sync = options => syncSite({ files, previous, request, checkRevision() {}, ...options });
  return { files, tree, previous, writes, request, sync };
}

test("first publish to an initialized repo adds public files and leaves unrelated paths alone", async () => {
  const { files, tree, writes, sync } = fixture();
  tree.splice(0, files.size);
  assert.deepEqual(await sync({ previous: null }), { commit: nextHead, changed: files.size });
  const created = writes.find(w => w.path === "/git/trees").body;
  assert.equal(created.base_tree, base);
  assert.deepEqual(created.tree.map(row => row.path), [...files.keys()]);
});

test("review only first-publish collisions, bounded to eight names and pinned to the reviewed head", async () => {
  const { files, tree, writes, sync } = fixture();
  const paths = Array.from({ length: 10 }, (_, i) => "assets/" + i + ".pdf");
  for (const path of paths) {
    tree.push({ path, type: "blob", mode: "100644", sha: blobId(Buffer.from("old")) });
    files.set(path, Buffer.from("replacement"));
  }
  const first = { previous: null };
  assert.deepEqual(await sync(first), { needsConfirmation: true, head, count: paths.length, paths: paths.slice(0, 8) });
  await assert.rejects(sync({ ...first, confirmedHead: nextHead }), { message: "remote_changed" });
  assert.deepEqual(writes, []);
  assert.deepEqual(await sync({ ...first, confirmedHead: head }), { commit: nextHead, changed: paths.length });
  assert.deepEqual(writes.find(row => row.path === "/git/trees").body.tree.map(row => row.path), paths);
});

test("honor a non-main branch, including slash-separated and URL-encoded segments", async () => {
  const { files, request, sync } = fixture();
  const refs = [];
  files.set("index.html", Buffer.from("Home"));
  await sync({ branch: "preview/首页+1", request(method, path, body) {
    if (!path.startsWith("/git/ref")) return request(method, path, body);
    refs.push([method, path]);
    return request(method, path.replace(/heads\/.+$/, "heads/main"), body);
  } });
  assert.deepEqual(refs, [
    ["GET", "/git/ref/heads/preview/%E9%A6%96%E9%A1%B5%2B1"],
    ["PATCH", "/git/refs/heads/preview/%E9%A6%96%E9%A1%B5%2B1"]
  ]);
});

test("bootstrap a verified empty repo once, then publish the remaining files without rewriting the seed", async () => {
  const { files, tree, request, writes, sync } = fixture();
  tree.length = 0;
  const license = Buffer.from("MIT License");
  files.set("LICENSE", async () => license);
  const first = { previous: null, request: async (method, path, body) => {
    if (path === "/git/ref/heads/main" && !tree.length) return null;
    if (method !== "PUT") return request(method, path, body);
    assert.equal(path, "/contents/LICENSE");
    assert.equal(body.content, license.toString("base64"));
    assert(!Object.hasOwn(body, "branch"));
    writes.push({ method, path, body });
    tree.push({ path: "LICENSE", mode: "100644", type: "blob", sha: blobId(license) });
    return { commit: { sha: head } };
  } };
  assert.deepEqual(await sync(first), { commit: nextHead, changed: files.size });
  assert.equal(writes[0].method, "PUT");
  const changes = writes.find(w => w.path === "/git/trees").body.tree;
  assert.equal(changes.length, files.size - 1);
  assert(!changes.some(item => item.path === "LICENSE"));
  assert.deepEqual(writes.find(w => w.path === "/git/commits").body.parents, [head]);
});

test("retry after an interrupted empty-repo upload reuses the existing seed", async () => {
  const { files, tree, writes, request, sync } = fixture();
  tree.length = 0;
  let seeds = 0;
  const first = { previous: null, request: async (method, path, body) => {
    if (path === "/git/ref/heads/main" && !tree.length) return null;
    if (method !== "PUT") return request(method, path, body);
    assert.equal(path, "/contents/index.html");
    tree.push({ path: "index.html", type: "blob", mode: "100644", sha: blobId(files.get("index.html")) });
    seeds++;
    throw Error("lost_response");
  } };
  await assert.rejects(sync(first), /lost_response/);
  assert.deepEqual(await sync(first), { commit: nextHead, changed: files.size - 1 });
  assert.equal(seeds, 1);
  assert.equal(writes.filter(w => w.method === "PATCH").length, 1);
});

test("never initialize a previously tracked or confirmed branch, or upload before asset validation", async () => {
  const { files, writes, sync } = fixture();
  const request = async (method, path) => {
    if (method !== "GET") writes.push(path);
    return null;
  };
  await assert.rejects(sync({ request }), { message: "remote_changed" });
  await assert.rejects(sync({ request, previous: null, confirmedHead: head }), { message: "remote_changed" });
  files.set("assets/missing", async () => { throw Error("missing_asset"); });
  await assert.rejects(sync({ request, previous: null }), /missing_asset/);
  assert.deepEqual(writes, []);
});

test("never replace a directory, symlink, non-directory ancestor or changed attachment type", async () => {
  for (const [path, type, mode] of [
    ["index.html", "tree", "040000"], ["index.html", "blob", "120000"],
    ["assets", "blob", "100644"], ["assets", "commit", "160000"]
  ]) {
    const { tree, writes, sync } = fixture();
    tree.push({ path, type, mode, sha: base });
    await assert.rejects(sync({ previous: null, confirmedHead: head }), { message: "remote_changed" });
    assert.deepEqual(writes, []);
  }
  const { files, tree, writes, sync } = fixture();
  files.delete("assets/old.pdf");
  tree.find(item => item.path === "assets/old.pdf").mode = "120000";
  await assert.rejects(sync(), { message: "remote_changed" });
  assert.deepEqual(writes, []);
});

test("identical public files need no writes, including after a lost success response", async () => {
  const { previous, sync, writes } = fixture();
  assert.deepEqual(await sync(), { commit: head, changed: 0 });
  previous.commit = "9".repeat(40);
  assert.deepEqual(await sync(), { commit: head, changed: 0 });
  assert.deepEqual(writes, []);
});

test("publish only changed files and retire only managed assets in one fast-forward", async () => {
  const { files, sync, writes } = fixture();
  const index = Buffer.from("<title>更新后的主页</title>");
  const pdf = Buffer.from([0x25, 0x50, 0x44, 0x46, 0, 0xff, 0x80]);
  files.set("index.html", index);
  files.set("assets/论文.pdf", async () => pdf);
  files.delete("assets/old.pdf");
  assert.deepEqual(await sync(), { commit: nextHead, changed: 3 });
  assert.deepEqual(writes.map(w => w.path), [
    "/git/blobs", "/git/blobs", "/git/trees", "/git/commits", "/git/refs/heads/main"
  ]);
  assert.deepEqual(writes.slice(0, 2).map(w => w.body.content).sort(),
    [index.toString("base64"), pdf.toString("base64")].sort());
  const { base_tree, tree } = writes[2].body;
  assert.equal(base_tree, base);
  assert.deepEqual(Object.fromEntries(tree.map(item => [item.path, item.sha])), {
    "index.html": blobId(index), "assets/论文.pdf": blobId(pdf), "assets/old.pdf": null
  });
  assert.equal(writes[3].body.tree, nextTree);
  assert.deepEqual(writes[3].body.parents, [head]);
  assert.deepEqual(writes[4].body, { sha: nextHead, force: false });
});

test("reject divergent remote changes before uploading any blobs", async () => {
  const { previous, files, writes, sync } = fixture();
  previous.commit = "9".repeat(40);
  files.set("index.html", Buffer.from("local changes"));
  await assert.rejects(sync(), { status: 409, message: "remote_changed" });
  assert.deepEqual(writes, []);
});

test("look up the base tree when the recursive response echoes the commit ID", async () => {
  const { files, sync, request, writes } = fixture();
  files.delete("assets/old.pdf");
  await sync({ request: async (method, path, body) => {
    if (method === "GET" && path === "/git/commits/" + head) return { tree: { sha: base } };
    const response = await request(method, path, body);
    if (response.tree) response.sha = head;
    return response;
  } });
  assert.equal(writes[0].body.base_tree, base);
});

test("a truncated recursive tree cannot be used to infer changes or deletions", async () => {
  const { sync, request, writes, files } = fixture();
  files.delete("assets/old.pdf");
  await assert.rejects(sync({ request: async (...args) => {
    const response = await request(...args);
    if (response.tree) response.truncated = true;
    return response;
  } }), { status: 409, message: "incomplete_tree" });
  assert.deepEqual(writes, []);
});

test("mismatched blob or branch IDs in successful HTTP responses still fail", async () => {
  for (const endpoint of ["/git/blobs", "/git/refs/heads/main"]) {
    const { sync, request, files, writes } = fixture();
    files.set("index.html", Buffer.from("draft"));
    await assert.rejects(sync({ request: async (method, path, body) => {
      const response = await request(method, path, body);
      if (path !== endpoint) return response;
      return method === "PATCH" ? { object: { sha: head } } : { sha: head };
    } }), { status: 502, message: "github_response" });
    assert.equal(writes.at(-1).path, endpoint);
  }
});

test("a changed attachment between hashing and upload aborts before writing", async () => {
  const { sync, writes, files } = fixture();
  let reads = 0;
  files.set("assets/new.pdf", async () => Buffer.from(String(++reads)));
  await assert.rejects(sync(), { status: 409, message: "conflict" });
  assert.deepEqual(writes, []);
});

test("a local save while preparing the commit prevents updating the branch", async () => {
  const { sync, writes, files } = fixture();
  files.set("index.html", Buffer.from("draft"));
  await assert.rejects(sync({ checkRevision() {
    if (writes.some(w => w.path === "/git/commits")) throw Error("conflict");
  } }), { message: "conflict" });
  assert.equal(writes.at(-1).path, "/git/commits");
});

test("a rejected branch update cannot be reported as success or retried with force", async () => {
  const { sync, request, files, writes } = fixture();
  files.delete("assets/old.pdf");
  await assert.rejects(sync({ request: async (...args) => {
    const response = await request(...args);
    if (args[0] === "PATCH") throw Error("remote_changed");
    return response;
  } }), { message: "remote_changed" });
  const updates = writes.filter(w => w.method === "PATCH");
  assert.equal(updates.length, 1);
  assert.equal(updates[0].body.force, false);
});
