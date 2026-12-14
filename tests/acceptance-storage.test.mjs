import assert from "node:assert/strict";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import ids from "../assets/resource-ids.js";
import { prependEntry } from "../tools/editor.mjs";
import { publicFiles } from "../tools/export.mjs";

const script = "content/resources.js";
const attachment = "assets/resources/reading.csv";
const initial = "label,value\n文献,1\n";
const article = { id: "Notes-2020", kind: "text", title: { zh: "笔记" }, text: { en: "Legacy text" } };
const legacy = { title: { zh: "阅读记录", en: "Reading log" }, category: "reading", file: attachment };
const categories = { other: { en: "Other" }, reading: { zh: "阅读", en: "Reading", icon: "📚" } };
const otherScripts = ["content.js", "content/publications.js", "content/news.js"];

function declarations(source) {
  return Object.fromEntries(Array.from(source.toString().matchAll(/^const (\w+) = ([\s\S]*?);$/gm),
    ([, key, value]) => [key, JSON.parse(value)]));
}

// A pre-tag, pre-version project with an ID-less file and a mixed-case article ID.
async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "acceptance-storage-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  const read = name => readFileSync(path(name), "utf8");
  for (const dir of ["content", "tools", "assets/resources"]) mkdirSync(path(dir), { recursive: true });
  for (const name of ["tools/store.mjs", "tools/versions.mjs", "assets/resource-ids.js"]) {
    copyFileSync(new URL("../" + name, import.meta.url), path(name));
  }
  const data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url)));
  const scripts = publicFiles({ ...data, resources: [] });
  for (const name of otherScripts) writeFileSync(path(name), scripts.get(name));
  writeFileSync(path(attachment), initial);
  writeFileSync(path(script), "// Legacy library\nconst resourceCategories = " + JSON.stringify(categories, null, 2)
    + ";\nconst resources = " + JSON.stringify([legacy, article], null, 2) + ";\n");
  let store, generation = 0;
  async function reopen() {
    store = await import(pathToFileURL(path("tools/store.mjs")).href + "?load=" + generation++);
    const fields = declarations(store.editorResources());
    ids.ensure(fields.resources);
    return fields;
  }
  const form = (fields, changed = ["resources"]) => {
    const body = new FormData();
    body.set("revision", store.revision());
    body.set("changed", JSON.stringify(changed));
    body.set("data", JSON.stringify({ ...data, resourceTags: {}, ...fields }));
    return body;
  };
  async function save(body) {
    const { data: saved, revision } = await store.saveProject(body);
    const fresh = await reopen();
    assert.equal(store.revision(), revision);
    assert.deepEqual(fresh.resources, saved.resources);
    assert.deepEqual(fresh.resourceCategories, saved.resourceCategories);
    for (const name of otherScripts) assert.equal(read(name), scripts.get(name).toString());
    return fresh;
  }
  const output = fields => publicFiles(store.checkedExport(form(fields)));
  const backups = () => readdirSync(path(".homepage-backups"));
  async function recover(name) {
    // Follow the documented local recovery procedure on the isolated project.
    cpSync(path(".homepage-backups/" + name), root, { recursive: true });
    return reopen();
  }
  return { start: await reopen(), read, path, form, save, reopen, backups, recover, output, get store() { return store; } };
}

test("draft first, then prepend and reopen preserve mixed private and public ordering and legacy links", async t => {
  const f = await fixture(t);
  const fields = f.start;
  const originalPaths = fields.resources.map(item => ids.path(item.id));
  fields.resourceTags = { hidden: { en: "Private-only tag" } };
  fields.resources.unshift({ ...article, id: "secret", text: { zh: "DRAFT_MARKER" }, status: "draft", tags: ["hidden"] });
  fields.resources.push({ id: "local", status: "draft", title: { zh: "DRAFT_TITLE" }, file: "upload:local" });
  const body = f.form(fields, ["resourceTags", "resources"]);
  body.set("upload:local", new File(["DRAFT_BYTES"], "private.md"));
  const first = await f.save(body);
  const stale = f.form(first);
  const privateFile = first.resources.at(-1).file;
  first.resources.unshift({ id: "link", kind: "link", title: { zh: "外链" }, url: "https://example.org/" });
  first.resources[2].title.zh = "阅读资料";
  first.resources[2].category = "other";
  const second = await f.save(f.form(first));
  await assert.rejects(f.store.saveProject(stale), { message: "conflict" });
  assert.deepEqual(await f.reopen(), second);
  assert.deepEqual(second.resourceCategories, categories);
  assert.deepEqual(second.resourceTags, fields.resourceTags);
  assert.equal(f.read(attachment), initial);
  assert.equal(readFileSync(f.store.editorAttachment(privateFile), "utf8"), "DRAFT_BYTES");
  assert.equal(existsSync(f.path(privateFile)), false);
  const files = f.output(second);
  assert.ok(files.has(attachment));
  assert.ok(!files.has(privateFile));
  assert.deepEqual([...files.keys()].filter(k => k.startsWith("r/")), ["r/link.html", ...originalPaths]);
  assert.doesNotMatch(f.store.previewHistory().source, /DRAFT_|private\.md/);
  for (const [name, bytes] of files) {
    assert.doesNotMatch(name, /\.homepage|secret|private\.md|^tools\//);
    if (bytes && /\.(?:js|html)$/.test(name)) assert.doesNotMatch(bytes.toString(), /DRAFT_|Private-only tag|private\.md/);
  }
});

test("replaying the pre-replacement backup restores attachment bytes, original permalink and private notes", async t => {
  const f = await fixture(t);
  f.start.resources.push({ ...article, id: "draft", status: "draft" });
  const before = await f.save(f.form(f.start));
  const oldBackups = f.backups();
  const edit = structuredClone(before);
  edit.resources[0].file = "upload:revision";
  edit.resources[2].text.en = "Changed note";
  const form = f.form(edit);
  form.set("upload:revision", new File(["new bytes"], "reading.csv"));
  form.set("replace:upload:revision", attachment);
  const changed = await f.save(form);
  assert.equal(changed.resources[0].file, attachment);
  assert.equal(f.read(attachment), "new bytes");
  const [backup] = f.backups().filter(name => !oldBackups.includes(name));
  const restored = await f.recover(backup);
  assert.deepEqual(restored, before);
  assert.equal(f.read(attachment), initial);
  assert.ok(f.output(restored).has(ids.path(before.resources[0].id)));
});

test("a backup from the first move to Trash recovers one visible copy and its original attachment", async t => {
  const f = await fixture(t);
  const edited = structuredClone(f.start);
  Object.assign(edited.resources[0], { status: "trashed", previousStatus: "published", trashedAt: new Date().toISOString() });
  const trash = await f.save(f.form(edited));
  assert.equal(f.output(trash).has(attachment), false);
  assert.equal(existsSync(f.path(attachment)), false);
  const restored = await f.recover(f.backups()[0]);
  assert.deepEqual(restored, f.start);
  assert.equal(f.read(attachment), initial);
  assert.ok(f.output(restored).has(attachment));
  // The overlay can leave a byte-identical vault copy. A later archive must
  // still remove the public file, and publishing again must retain its URL.
  restored.resources[0].status = "archived";
  const archived = await f.save(f.form(restored));
  assert.equal(existsSync(f.path(attachment)), false);
  assert.equal(readFileSync(f.store.editorAttachment(attachment), "utf8"), initial);
  assert.deepEqual(declarations(f.store.previewHistory().source).resources.map(r => r.id), [article.id]);
  assert.ok(!f.output(archived).has(attachment));
  archived.resources[0].status = "published";
  const published = await f.save(f.form(archived));
  assert.equal(f.read(attachment), initial);
  assert.ok(f.output(published).has(ids.path(f.start.resources[0].id)));
  assert.deepEqual(published.resources.map(r => r.id), f.start.resources.map(r => r.id));
});

test("undoing a purge from its local backup keeps the recovered item and attachment private", async t => {
  const f = await fixture(t);
  const fields = structuredClone(f.start);
  Object.assign(fields.resources[0], { status: "trashed", previousStatus: "draft", trashedAt: new Date().toISOString() });
  const trashed = await f.save(f.form(fields));
  const beforePurge = f.backups();
  const removed = { ...trashed, resources: trashed.resources.slice(1) };
  await f.save(f.form(removed));
  assert.throws(() => f.store.editorAttachment(attachment));
  const [backup] = f.backups().filter(name => !beforePurge.includes(name));
  const recovered = await f.recover(backup);
  assert.deepEqual(recovered, trashed);
  assert.equal(readFileSync(f.store.editorAttachment(attachment), "utf8"), initial);
  assert.equal(existsSync(f.path(attachment)), false);
  const files = f.output(recovered);
  assert.equal(files.has(attachment), false);
  assert.equal(files.has(ids.path(trashed.resources[0].id)), false);
});

test("restoring a pre-publication backup hides leftover public bytes until publication resumes", async t => {
  const f = await fixture(t);
  const fields = structuredClone(f.start);
  fields.resources[0].status = "draft";
  const draft = await f.save(f.form(fields));
  const beforePublish = f.backups();
  fields.resources[0].status = "published";
  await f.save(f.form(fields));
  assert.equal(readFileSync(f.store.editorAttachment(attachment, true), "utf8"), initial);
  const [backup] = f.backups().filter(name => !beforePublish.includes(name));
  const restored = await f.recover(backup);
  assert.deepEqual(restored, draft);
  assert.throws(() => f.store.editorAttachment(attachment, true), { status: 404 });
  assert.equal(readFileSync(f.store.editorAttachment(attachment), "utf8"), initial);
  assert.equal(f.output(restored).has(attachment), false);
  restored.resources[0].status = "published";
  const published = await f.save(f.form(restored));
  assert.equal(readFileSync(f.store.editorAttachment(attachment, true), "utf8"), initial);
  assert.ok(f.output(published).has(ids.path(draft.resources[0].id)));
});

test("the legacy quick upload backs up both catalogs and shifts private rows with the existing order", async t => {
  const f = await fixture(t);
  const fields = structuredClone(f.start);
  fields.resources.splice(1, 0, { ...article, id: "private-note", status: "draft" });
  const before = await f.save(f.form(fields));
  const oldBackups = f.backups();
  const file = await f.store.attachment(new File(["quick bytes"], "quick.csv"), "file");
  const row = { id: "quick", file: file.path, category: "added", title: { en: "Quick upload" } };
  const label = { zh: "新分类", en: "New category" };
  f.store.saveQuickEntry("resources", source => prependEntry(source, "resources", row, label), file);
  const current = await f.reopen();
  assert.deepEqual(current.resources, [row, ...before.resources]);
  assert.deepEqual(current.resourceCategories, { added: label, ...categories });
  assert.equal(f.read(row.file), "quick bytes");
  assert.doesNotMatch(f.read(script), /private-note/);
  const [backup] = f.backups().filter(name => !oldBackups.includes(name));
  const restored = await f.recover(backup);
  assert.deepEqual(restored, before);
  assert.equal(f.output(restored).has(row.file), false);
  assert.equal(f.read(attachment), initial);
});
