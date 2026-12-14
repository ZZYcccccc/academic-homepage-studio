import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { publicFiles } from "../tools/export.mjs";

const resourceScript = "content/resources.js";
const legacy = { title: { en: "File" }, file: "assets/resources/file.txt" };
const note = {
  kind: "text", id: "notes", category: "other", pinned: true, keywords: "notes",
  title: { zh: "读书笔记", en: "Notes" }, description: { zh: "第一章" },
  text: {
    zh: "  第一段\n\n第二段\t末尾保留空格  \n",
    en: 'Quotes " \\ </script> ${literal}\r\n\u2028const resources = [];\u2029const resourceCategories = {};'
  }
};

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "homepage-text-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = name => join(dir, name);
  for (const folder of ["content", "tools/example", "assets/resources"]) {
    mkdirSync(path(folder), { recursive: true });
  }
  copyFileSync(new URL("../assets/resource-ids.js", import.meta.url), path("assets/resource-ids.js"));
  copyFileSync(new URL("../tools/versions.mjs", import.meta.url), path("tools/versions.mjs"));
  copyFileSync(new URL("../tools/store.mjs", import.meta.url), path("tools/store.mjs"));
  const store = await import(pathToFileURL(path("tools/store.mjs")).href);
  const data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url), "utf8"));
  data.resources = [legacy];
  writeFileSync(path(legacy.file), "Unchanged");
  for (const [name, bytes] of publicFiles(data)) {
    if (name.endsWith(".js") && bytes) writeFileSync(path(name), bytes);
  }
  const form = resources => new URLSearchParams({
    revision: store.revision(), changed: '["resources"]', data: JSON.stringify({ ...data, resources })
  });
  return { ...store, path, data, form };
}

function entries(bytes) {
  return JSON.parse(bytes.toString().match(/^const resources = (\[[\s\S]*\]);\s*$/m)[1]);
}

test("text can be saved, exported, edited and removed alongside an existing attachment", async t => {
  const { path, form, saveProject, checkedExport } = await fixture(t);
  const rows = (await saveProject(form([note, legacy]))).data.resources;
  assert.match(rows[1].id, /^legacy-/);
  assert.ok(Number.isFinite(Date.parse(rows[0].createdAt)));
  assert.deepEqual(rows, [{ ...note, version: "v1.0", createdAt: rows[0].createdAt, updatedAt: rows[0].createdAt },
    { ...legacy, id: rows[1].id }]);
  assert.deepEqual(entries(readFileSync(path(resourceScript))), rows);
  const files = publicFiles(checkedExport(form(rows)));
  assert.deepEqual(entries(files.get(resourceScript)), rows);
  assert.deepEqual([...files.keys()].filter(key => key.startsWith("assets/resources/")), [legacy.file]);
  const edited = { ...note, title: { zh: "改题" }, text: { en: "Changed" } };
  const result = await saveProject(form([edited, legacy]));
  const updatedAt = result.data.resources[0].updatedAt;
  assert.ok(updatedAt > rows[0].updatedAt);
  assert.deepEqual(entries(readFileSync(path(resourceScript))), [
    { ...edited, version: "v1.0", createdAt: rows[0].createdAt, updatedAt }, rows[1]]);
  await saveProject(form([legacy]));
  assert.deepEqual(entries(readFileSync(path(resourceScript))), [rows[1]]);
  assert.equal(readFileSync(path(legacy.file), "utf8"), "Unchanged");
  assert.deepEqual(readdirSync(path("assets/resources")), ["file.txt"]);
});

test("invalid text, duplicate resource IDs and mixed attachments fail before writing", async t => {
  const { form, revision, saveProject, checkedExport } = await fixture(t);
  const before = revision();
  const invalid = [
    { id: "" }, { id: "   " }, { id: undefined }, { title: { zh: "\n" } },
    { text: { zh: " ", en: "" } }, { text: "not bilingual" }, { text: { en: 7 } },
    { file: legacy.file }, { file: "upload:missing" }, { description: [] }, { keywords: 1 }
  ].map(value => [{ ...note, ...value }]);
  invalid.push([note, note], [note, { ...legacy, id: note.id }]);
  for (const rows of invalid) {
    const error = { status: 400, message: "invalid_data" };
    await assert.rejects(saveProject(form(rows)), error);
    assert.throws(() => checkedExport(form(rows)), error);
    assert.equal(revision(), before);
  }
});

test("inline examples need no file and hidden resources and local drafts stay out of exports", async t => {
  const { path, data, exampleDraft, form, checkedExport } = await fixture(t);
  writeFileSync(path("tools/example/data.json"), JSON.stringify({ ...data, resources: [note] }));
  const staged = exampleDraft();
  assert.deepEqual(staged.files, {});
  assert.deepEqual(staged.data.resources, [note]);
  const draft = { ...note, localDraft: "private", text: { ...note.text, draft: "private" } };
  const build = () => entries(publicFiles(checkedExport(form([draft]))).get(resourceScript));
  assert.deepEqual(build(), [note]);
  data.profile.settings = { language: "zh", theme: "dark", hidden: ["resources"] };
  assert.deepEqual(build(), []);
});
