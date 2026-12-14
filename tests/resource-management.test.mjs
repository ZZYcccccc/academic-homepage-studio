import assert from "node:assert/strict";
import { test } from "node:test";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { publicFiles } from "../tools/export.mjs";

const resourceFile = "content/resources.js";
const note = { id: "note", kind: "text", title: { zh: "标题" }, text: { zh: "正文" }, category: "other" };
const link = { id: "link", kind: "link", title: { en: "Web" }, url: "https://example.org/" };
const bin = item => ({ ...item, status: "trashed", previousStatus: item.status || "published", trashedAt: new Date().toISOString() });

async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "resource-states-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  for (const dir of ["content", "tools", "assets/resources"]) mkdirSync(path(dir), { recursive: true });
  for (const name of ["tools/store.mjs", "tools/versions.mjs", "assets/resource-ids.js"]) {
    copyFileSync(new URL("../" + name, import.meta.url), path(name));
  }
  const store = await import(pathToFileURL(path("tools/store.mjs")));
  let data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url)));
  data.resources = [];
  for (const [name, bytes] of publicFiles(data)) if (name.endsWith(".js") && bytes) writeFileSync(path(name), bytes);
  const form = (rows = data.resources, id = "note") => {
    const body = new FormData();
    body.set("revision", store.revision());
    body.set("changed", '["resources"]');
    body.set("data", JSON.stringify({ ...data, resources: rows }));
    body.set("id", id);
    return body;
  };
  const save = async (rows, file) => {
    const body = form(rows);
    if (file) body.set("upload:test", new File([file], "data.txt"));
    const result = await store.saveProject(body);
    assert.equal(store.revision(), result.revision);
    data = result.data;
    return data.resources;
  };
  const output = rows => publicFiles(store.checkedExport(form(rows)));
  return { ...store, form, save, output, path, source: () => readFileSync(path(resourceFile), "utf8") };
}

test("drafts, archive and trash survive a fresh load but never appear in published data or share pages", async t => {
  const f = await fixture(t);
  const a = { ...note, id: "draft-only", status: "draft", text: { zh: "" } };
  const b = { ...link, id: "archive-only", status: "archived" };
  const c = bin({ ...note, id: "bin-only" });
  const stale = f.form();
  const rows = await f.save([a, note, b, c]);
  const ids = source => JSON.parse(source.split("const resources = ")[1].split(";\n")[0]).map(r => r.id);
  assert.deepEqual(ids(f.editorResources()), rows.map(row => row.id));
  assert.deepEqual(ids(f.source()), ["note"]);
  assert.deepEqual(ids(f.previewHistory().source), ["note"]);
  const forged = rows.map(row => ({ ...row, status: "published", ...(row === rows[0] ? { text: note.text } : {}) }));
  for (const files of [f.output(), f.output(forged)]) {
    assert.deepEqual(ids(files.get(resourceFile).toString()), ["note"]);
    assert.deepEqual([...files.keys()].filter(key => key.startsWith("r/")), ["r/note.html"]);
  }
  assert.throws(() => f.checkedExport(stale), { message: "conflict" });
  const rev = f.revision();
  await f.save([{ ...a, title: { zh: "写作中" } }, note, b, c]);
  assert.notEqual(f.revision(), rev);
  assert.deepEqual(ids(f.source()), ["note"]);
  await assert.rejects(f.save([{ ...a, status: "published" }]), { message: "invalid_data" });
  await assert.rejects(f.save([{ ...note, status: "other" }]), { message: "invalid_data" });
});

test("older private text stays private after publication, including opted-in history and version restore", async t => {
  const f = await fixture(t);
  const [draft] = await f.save([{ ...note, status: "draft", historyPublic: true, text: { zh: "private A" } }]);
  const [next] = await f.save([{ ...draft, text: { zh: "private B" } }]);
  const [published] = await f.save([{ ...next, status: "published", text: { zh: "released" } }]);
  assert.doesNotMatch(f.output().get(resourceFile).toString(), /private|history/);
  assert.doesNotMatch(f.previewHistory().source, /private/);
  const body = f.form();
  const history = f.versionHistory(body).history;
  assert.equal(history.length, 2);
  await f.save([{ ...published, status: "archived" }]);
  const restore = f.form();
  restore.set("historyId", history[1].historyId);
  const result = await f.restoreVersion(restore);
  assert.equal(result.data.resources[0].status, "archived");
  assert.equal(result.data.resources[0].text.zh, "private A");
  assert.doesNotMatch(f.source(), /private A|released/);
});

test("private attachments move out of the web root, restore with their URL and retire only after the last reference", async t => {
  const f = await fixture(t);
  const [draft] = await f.save([{ id: "guide", file: "upload:test", title: { zh: "讲义" }, status: "draft" }], "A");
  const file = draft.file;
  const read = () => readFileSync(f.editorAttachment(file), "utf8");
  assert.equal(read(), "A");
  assert.equal(existsSync(f.path(file)), false);
  assert.ok(!f.output().has(file));
  const published = { ...draft, status: "published" };
  await f.save([draft, { ...published, id: "shared" }]);
  assert.ok(existsSync(f.path(file)));
  assert.ok(f.output().has(file));
  await f.save([bin(published)]);
  assert.equal(existsSync(f.path(file)), false);
  assert.equal(read(), "A");
  await f.save([published]);
  assert.ok(f.output().has(file));
  assert.ok(f.output().has("r/guide.html"));
  await f.save([bin(published)]);
  await f.save([]);
  assert.throws(read);
});

test("attachment replacement in a draft preserves its private snapshot without exposing the old bytes", async t => {
  const f = await fixture(t);
  const [first] = await f.save([{ id: "guide", file: "upload:test", title: { en: "Guide" }, status: "draft" }], "A");
  const [second] = await f.save([{ ...first, file: "upload:test" }], "B");
  assert.throws(() => f.editorAttachment(first.file));
  const body = f.form(undefined, "guide");
  const [old] = f.versionHistory(body).history;
  body.set("historyId", old.historyId);
  const restored = (await f.restoreVersion(body)).data.resources[0];
  assert.equal(readFileSync(f.editorAttachment(restored.file), "utf8"), "A");
  assert.equal(restored.status, "draft");
  await f.save([{ ...restored, status: "published", historyPublic: true }]);
  assert.ok(![...f.output().keys()].some(path => path.startsWith("assets/history/")));
  assert.throws(() => f.editorAttachment(second.file));
});

test("link checks take the saved URL, reject unknown IDs, trash and stale requests", async t => {
  const f = await fixture(t);
  await f.save([link, note]);
  const request = f.form([], "link");
  request.set("url", "https://unrelated.invalid/");
  assert.equal(f.savedLink(request), link.url);
  assert.throws(() => f.savedLink(f.form()), { message: "invalid_url" });
  await f.save([bin(link), note]);
  assert.throws(() => f.savedLink(request), { message: "conflict" });
  assert.throws(() => f.savedLink(f.form([], "link")), { message: "invalid_url" });
});
