import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { publicFiles } from "../tools/export.mjs";

const script = "content/resources.js";
const file = { id: "guide", title: { en: "Guide" }, file: "assets/resources/guide.txt", filename: "guide.txt", bytes: 3 };
const link = { kind: "link", id: "ref", title: { zh: "文献" }, url: "https://example.org/书?q=a%20b#page",
  description: { en: "Reading" }, category: "other", tags: ["topic"], pinned: true, keywords: "papers" };
const note = { kind: "text", id: "note", title: { en: "Note" }, text: { zh: "# 笔记" }, markdown: true };
const entries = source => JSON.parse(source.toString().match(/^const resources = (\[[\s\S]*?\]);$/m)[1]);

async function fixture(t, resources = []) {
  const root = mkdtempSync(join(tmpdir(), "homepage-types-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  for (const dir of ["tools/example", "content", "assets/resources"]) mkdirSync(path(dir), { recursive: true });
  copyFileSync(new URL("../assets/resource-ids.js", import.meta.url), path("assets/resource-ids.js"));
  copyFileSync(new URL("../tools/versions.mjs", import.meta.url), path("tools/versions.mjs"));
  copyFileSync(new URL("../tools/store.mjs", import.meta.url), path("tools/store.mjs"));
  const store = await import(pathToFileURL(path("tools/store.mjs")).href);
  const data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url), "utf8"));
  data.resources = resources;
  data.resourceTags = { topic: { zh: "专题" } };
  for (const [name, bytes] of publicFiles(data)) {
    if (name.endsWith(".js") && bytes) writeFileSync(path(name), bytes);
  }
  const form = (rows, changed = ["resources"]) => {
    const body = new FormData();
    body.set("revision", store.revision());
    body.set("changed", JSON.stringify(changed));
    body.set("data", JSON.stringify({ ...data, resources: rows }));
    return body;
  };
  const read = name => readFileSync(path(name), "utf8");
  const backups = name => readdirSync(path(".homepage-backups")).map(dir => join(".homepage-backups", dir, name))
    .filter(candidate => existsSync(path(candidate))).map(read);
  return { ...store, path, form, read, backups };
}

function upload(body, key, name, previous, bytes = "new") {
  body.set(key, new File([bytes], name));
  if (previous) body.set("replace:" + key, previous);
  return body;
}

test("links and Markdown save without attachments and only public fields reach the website", async t => {
  const { form, path, read, saveProject, checkedExport, exampleDraft } = await fixture(t);
  const rows = [{ ...link, draft: "private" }, { ...note, text: { ...note.text, draft: "private" } }];
  const saved = await saveProject(form(rows, ["resourceTags", "resources"]));
  assert.deepEqual(entries(read(script)), saved.data.resources);
  const content = items => items.map(({ createdAt, updatedAt, version, ...rest }) => {
    assert.ok(Number.isFinite(Date.parse(createdAt)));
    assert.equal(updatedAt, createdAt);
    assert.equal(version, "v1.0");
    return rest;
  });
  assert.deepEqual(content(saved.data.resources), rows);
  assert.deepEqual(readdirSync(path("assets/resources")), []);
  writeFileSync(path("tools/example/data.json"), JSON.stringify(saved.data));
  assert.deepEqual(exampleDraft().files, {});
  const files = publicFiles(checkedExport(form(rows)));
  assert.deepEqual(content(entries(files.get(script))), [link, note]);
  assert.equal([...files.keys()].some(key => key.startsWith("assets/resources/")), false);
  for (const name of ["resource-types.js", "markdown.css", "marked.umd.js", "marked-LICENSE.md"]) {
    assert.ok(files.has("assets/" + name));
  }
});

test("invalid web links, mixed resource types and ambiguous IDs never write files", async t => {
  const { form, revision, path, saveProject, checkedExport } = await fixture(t);
  const before = revision();
  async function reject(rows, message) {
    const body = upload(form(rows, ["resources", "resourceTags"]), "upload:bad", "bad.txt");
    await assert.rejects(saveProject(body), { status: 400, message });
    assert.throws(() => checkedExport(body), { status: 400, message });
  }
  for (const url of [undefined, "", "#home", "/page", "javascript:void(0)", "ftp://example.org", "http:///path",
    "https://@example.org", "https://user:pw@example.org", "https://example.org\\dir", "https://example.org/a b",
    "https://example.org/a\nb", "https://example.org/a\u0085b"]) await reject([{ ...link, url }], "invalid_url");
  for (const patch of [{ title: { en: " " } }, { id: "" }, { file: "upload:bad" }, { text: note.text },
    { markdown: false }, { tags: ["missing"] }, { pinned: 1 }, { description: "invalid" }]) {
    await reject([{ ...link, ...patch }], "invalid_data");
  }
  await reject([link, { ...file, id: link.id }], "invalid_data");
  await reject([{ ...note, markdown: "true" }], "invalid_data");
  await reject([{ ...note, file: "upload:bad" }], "invalid_data");
  assert.equal(revision(), before);
  assert.deepEqual(readdirSync(path("assets/resources")), []);
});

test("a batch can replace exclusive and legacy attachments in place with backups and stale-save protection", async t => {
  const legacy = { title: { zh: "旧文件" }, file: "assets/resources/legacy.csv" };
  const { form, path, read, backups, revision, saveProject } = await fixture(t, [legacy, file]);
  writeFileSync(path(legacy.file), "old CSV");
  writeFileSync(path(file.file), "old");
  // A first attachment added by quick upload can leave a trailing comma.
  writeFileSync(path(script), read(script).replace(/\n\];$/, ",\n];"));
  const body = form([{ ...file, file: "upload:a" }, { ...legacy, file: "upload:b" }]);
  upload(body, "upload:a", "guide.txt", file.file);
  upload(body, "upload:b", "数据.CSV", legacy.file, "a,b");
  const saved = await saveProject(body);
  assert.deepEqual(saved.data.resources.map(row => row.file), [file.file, legacy.file]);
  assert.equal(saved.data.resources[1].filename, "数据.CSV");
  assert.equal(read(file.file), "new");
  assert.equal(read(legacy.file), "a,b");
  assert.deepEqual(backups(file.file), ["old"]);
  assert.deepEqual(backups(legacy.file), ["old CSV"]);
  assert.match(saved.data.resources[0].fileHash, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(publicFiles(saved.data).get(script).toString(), /fileHash/);
  const next = form([{ ...saved.data.resources[0], file: "upload:a" }, saved.data.resources[1]]);
  await saveProject(upload(next, "upload:a", "guide.txt", file.file, "two"));
  assert.notEqual(revision(), saved.revision);
  await assert.rejects(saveProject(body), { status: 409, message: "conflict" });
  assert.equal(read(file.file), "two");
});

test("shared paths, encoded aliases and forged replacement targets are left untouched", async t => {
  const alias = { ...file, id: "alias", file: "./assets/%72esources/guide.txt#copy" };
  const { form, path, read, saveProject } = await fixture(t, [file, alias]);
  writeFileSync(path(file.file), "old");
  const manual = "assets/resources/manual.txt";
  writeFileSync(path(manual), "private");
  const body = form([{ ...file, file: "upload:a" }, alias, { ...file, id: "new", file: "upload:b" }]);
  upload(body, "upload:a", "guide.txt", file.file);
  upload(body, "upload:b", "manual.txt", manual);
  const { data } = await saveProject(body);
  assert.notEqual(data.resources[0].file, file.file);
  assert.notEqual(data.resources[2].file, manual);
  assert.equal(read(file.file), "old");
  assert.equal(read(manual), "private");
});

test("an uncertain owner cannot replace an existing file, even when the old row is removed", async t => {
  const { form, path, read, saveProject } = await fixture(t, [file]);
  writeFileSync(path(file.file), "old");
  const body = form([{ ...file, id: "other", file: "upload:a" }]);
  const saved = await saveProject(upload(body, "upload:a", "guide.txt", file.file));
  assert.notEqual(saved.data.resources[0].file, file.file);
  assert.equal(read(file.file), "old");
  // A hand-written resource array is never evaluated to determine ownership.
  writeFileSync(path(script), read(script).replace(/^const resources = [\s\S]+$/m,
    'const resources = [{ id: "guide", title: {en: "Guide"},\n  file: "assets/resources/guide.txt"\n}];'));
  const next = form([{ ...file, file: "upload:a" }]);
  const fresh = await saveProject(upload(next, "upload:a", "guide.txt", file.file));
  assert.notEqual(fresh.data.resources[0].file, file.file);
  assert.equal(read(file.file), "old");
});

test("format changes get a safe new path and same-format source uploads retain .download", async t => {
  const { form, read, path, backups, saveProject } = await fixture(t, [file]);
  writeFileSync(path(file.file), "old");
  const body = form([{ ...file, file: "upload:a", fileHash: "obsolete" }]);
  const result = await saveProject(upload(body, "upload:a", "source.js", file.file));
  const row = result.data.resources[0];
  assert.match(row.file, /^assets\/resources\/[a-f0-9-]+\.download$/);
  assert.equal(row.fileHash, undefined);
  assert.deepEqual(backups(file.file), ["old"]);
  const next = form([{ ...row, file: "upload:a" }]);
  const updated = await saveProject(upload(next, "upload:a", "main.js", row.file, "updated"));
  assert.equal(updated.data.resources[0].file, row.file);
  assert.equal(read(row.file), "updated");
});

test("a failed retirement rolls back both in-place and new uploads with the content script", async t => {
  const broken = { ...file, id: "broken", file: "assets/resources/broken.txt" };
  const { form, path, read, saveProject, revision } = await fixture(t, [file, broken]);
  writeFileSync(path(file.file), "old");
  mkdirSync(path(broken.file));
  const before = revision();
  const body = form([{ ...file, file: "upload:a" }, { ...file, id: "new", file: "upload:b" }]);
  upload(body, "upload:a", "guide.txt", file.file);
  upload(body, "upload:b", "different.webp");
  await assert.rejects(saveProject(body), { status: 400, message: "invalid_file" });
  assert.equal(revision(), before);
  assert.equal(read(file.file), "old");
  assert.deepEqual(readdirSync(path("assets/resources")).sort(), ["broken.txt", "guide.txt"]);
});

test("an oversized file or batch fails before changing existing bytes", async t => {
  const { form, path, read, saveProject, maxFile } = await fixture(t, [file]);
  writeFileSync(path(file.file), "old");
  for (const sizes of [[maxFile + 1], [maxFile, maxFile, maxFile, maxFile]]) {
    const body = form(sizes.map((_, i) => ({ ...file, id: i ? "new" + i : file.id, file: "upload:" + i })));
    sizes.forEach((size, i) => {
      const input = new File(["new"], "guide.txt");
      Object.defineProperty(input, "size", { value: size });
      body.set("upload:" + i, input);
    });
    body.set("replace:upload:0", file.file);
    await assert.rejects(saveProject(body), { status: 413, message: "too_large" });
    assert.equal(read(file.file), "old");
    assert.deepEqual(readdirSync(path("assets/resources")), ["guide.txt"]);
  }
});
