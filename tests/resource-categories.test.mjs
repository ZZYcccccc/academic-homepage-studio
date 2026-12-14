import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import { prependEntry } from "../tools/editor.mjs";
import { publicFiles } from "../tools/export.mjs";

const script = "content/resources.js";
const original = { id: "original", title: { zh: "旧资料" }, category: "other", file: "assets/resources/original.txt" };
const category = "category-notes";
const label = { zh: "笔记", en: 'Notes "A"\u2028const resources = [];\u2029const resourceCategories = {};' };
const upload = { id: "upload", title: { zh: "讲义" }, category, file: "assets/resources/notes.txt" };

function readContent(source) {
  return {
    resourceCategories: JSON.parse(source.match(/^const resourceCategories = (\{[\s\S]*?\});$/m)[1]),
    resources: JSON.parse(source.match(/^const resources = (\[[\s\S]*?\]);$/m)[1])
  };
}

test("quick uploads add and reuse one category without changing existing content", () => {
  const source = '// const resources = [];\nconst resourceCategories = {"other":{"zh":"其他"}};\n' +
    "const resources = [" + JSON.stringify(original) + "];";
  const first = prependEntry(source, "resources", upload, label);
  const next = { ...upload, id: "next", file: "assets/resources/next.txt" };
  const second = prependEntry(first, "resources", next);
  assert.ok(second.startsWith("// const resources = [];\n"));
  assert.doesNotMatch(second, /[\u2028\u2029]/);
  assert.deepEqual(readContent(second), {
    resourceCategories: { [category]: label, other: { zh: "其他" } }, resources: [next, upload, original]
  });
  assert.throws(() => prependEntry("const resources = [];", "resources", upload, label), { message: "write_failed" });
});

test("a category shared by a file and a text can be renamed or removed without losing resources", async t => {
  const root = mkdtempSync(join(tmpdir(), "homepage-categories-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  for (const name of ["content", "tools", "assets/resources"]) mkdirSync(path(name), { recursive: true });
  copyFileSync(new URL("../assets/resource-ids.js", import.meta.url), path("assets/resource-ids.js"));
  copyFileSync(new URL("../tools/versions.mjs", import.meta.url), path("tools/versions.mjs"));
  copyFileSync(new URL("../tools/store.mjs", import.meta.url), path("tools/store.mjs"));
  const { saveProject, checkedExport, revision } = await import(pathToFileURL(path("tools/store.mjs")).href);
  const data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url), "utf8"));
  data.resources = [original];
  writeFileSync(path(original.file), "Unchanged");
  for (const [name, bytes] of publicFiles(data)) {
    if (name.endsWith(".js") && bytes) writeFileSync(path(name), bytes);
  }
  const source = prependEntry(readFileSync(path(script), "utf8"), "resources", upload, label);
  writeFileSync(path(script), source);
  writeFileSync(path(upload.file), "Notes");
  Object.assign(data, readContent(source));
  const note = { id: "note", kind: "text", title: { zh: "复习" }, text: { zh: "正文" }, category };
  data.resources.unshift(note);
  const form = changed => new URLSearchParams({
    data: JSON.stringify(data), revision: revision(), changed: JSON.stringify(changed)
  });
  const first = await saveProject(form(["resources"]));
  data.resources = first.data.resources;
  data.resourceCategories[category] = { en: "Course notes" };
  data.resourceCategories.unused = { zh: "空分类" };
  await saveProject(form(["resourceCategories"]));
  const saved = readContent(readFileSync(path(script), "utf8"));
  assert.deepEqual(saved.resourceCategories, data.resourceCategories);
  assert.deepEqual(saved.resources, [{ ...note, createdAt: first.data.resources[0].createdAt,
    updatedAt: first.data.resources[0].createdAt, version: "v1.0" }, upload, original]);
  const files = publicFiles(checkedExport(form([])));
  assert.deepEqual(readContent(files.get(script).toString()), {
    resourceCategories: { [category]: { en: "Course notes" }, other: data.resourceCategories.other },
    resources: saved.resources
  });

  const editor = { document: { querySelector: () => null } };
  runInNewContext(readFileSync(new URL("../tools/editor.js", import.meta.url), "utf8"), editor);
  const legacy = { ...original, id: "legacy", category: "missing" };
  data.resources.push({ ...legacy });
  editor.removeResourceCategory(data, "other");
  editor.removeResourceCategory(data, "missing");
  assert.deepEqual(data.resourceCategories, saved.resourceCategories);
  assert.deepEqual(data.resources, [...saved.resources, legacy]);
  editor.removeResourceCategory(data, category);
  const moved = await saveProject(form(["resourceCategories", "resources"]));
  const { other, unused } = saved.resourceCategories;
  const resources = moved.data.resources;
  assert.deepEqual(resources.map(({ createdAt, updatedAt, version, ...row }) => row),
    [{ ...note, category: "other" }, { ...upload, category: "other" }, original, legacy]);
  assert.deepEqual(readContent(readFileSync(path(script), "utf8")), { resourceCategories: { other, unused }, resources });
  const exported = publicFiles(checkedExport(form([])));
  assert.deepEqual(readContent(exported.get(script).toString()), { resourceCategories: { other }, resources });
  assert.equal(readFileSync(path(upload.file), "utf8"), "Notes");
  assert.equal(readFileSync(path(original.file), "utf8"), "Unchanged");
});
