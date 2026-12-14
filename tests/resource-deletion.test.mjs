import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { publicFiles } from "../tools/export.mjs";

const script = "content/resources.js";
const assets = "assets/resources";
const resourceCategories = { other: { zh: "其他" }, notes: { zh: "笔记", icon: "📚" } };
const resourceTags = { old: { zh: "旧资料" }, topic: { en: "Topic" } };
const kept = [
  { id: "legacy", title: { en: "Legacy" }, file: assets + "/shared.csv", category: "notes" },
  { kind: "text", id: "keep", title: { zh: "保留" }, text: { zh: "正文" }, category: "notes", tags: ["topic"] }
];
const resources = [
  { kind: "file", id: "file", title: { en: "Private" }, file: assets + "/private.txt", category: "other" },
  { kind: "text", id: "plain", title: { zh: "纯文本" }, text: { zh: "待删除" }, tags: ["old", "topic"] },
  kept[0],
  { kind: "link", id: "link", title: { zh: "外链" }, url: "https://example.org/old", pinned: true },
  { kind: "text", id: "md", title: { en: "Markdown" }, text: { en: "# Old" }, markdown: true },
  { id: "copy", title: { en: "Copy" }, file: assets + "/shared.csv" },
  kept[1],
  { id: "course", title: { en: "Course" }, file: assets + "/course.md" }
];

function declarations(source) {
  return Object.fromEntries(Array.from(source.toString().matchAll(/^const (\w+) = ([\s\S]*?);$/gm),
    ([, key, value]) => [key, JSON.parse(value)]));
}

async function fixture(t, { broken = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "homepage-deletion-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  for (const dir of ["tools", "content", assets]) mkdirSync(path(dir), { recursive: true });
  copyFileSync(new URL("../assets/resource-ids.js", import.meta.url), path("assets/resource-ids.js"));
  copyFileSync(new URL("../tools/versions.mjs", import.meta.url), path("tools/versions.mjs"));
  copyFileSync(new URL("../tools/store.mjs", import.meta.url), path("tools/store.mjs"));
  const store = await import(pathToFileURL(path("tools/store.mjs")).href);
  const course = { title: { en: "Course" }, syllabus: "./assets/%72esources/course.md?ref=1#week" };
  const data = {
    profile: { name: { en: "Test" }, bio: { en: [] } }, socialLinks: {}, paperSearch: {},
    education: [], experience: [], studentGroups: [], publications: [], newsItems: [],
    teaching: [{ university: { en: "University" }, courses: [course] }],
    resourceCategories, resourceTags, resources: [...resources]
  };
  if (broken) {
    data.resources.push({ title: { en: "Broken" }, file: assets + "/broken.pdf" });
    mkdirSync(path(assets + "/broken.pdf"));
  }
  for (const [name, bytes] of publicFiles(data)) {
    if (name.endsWith(".js") && bytes) writeFileSync(path(name), bytes);
  }
  for (const file of ["private.txt", "shared.csv", "course.md"]) writeFileSync(path(assets + "/" + file), file);
  const read = name => readFileSync(path(name), "utf8");
  const list = name => readdirSync(path(name)).sort();
  const form = rows => new URLSearchParams({
    revision: store.revision(), changed: '["resources"]', data: JSON.stringify({ ...data, resources: rows })
  });
  return { ...store, form, read, list };
}

test("bulk removal saves the remaining rows in order and exports only their categories, tags and referenced files", async t => {
  const { form, read, list, saveProject, checkedExport, revision } = await fixture(t);
  const before = read(script);
  const stale = form([]);
  const saved = await saveProject(form(kept));
  assert.deepEqual(declarations(read(script)), { resourceCategories, resourceTags, resources: kept });
  await assert.rejects(saveProject(stale), { status: 409, message: "conflict" });
  assert.throws(() => checkedExport(stale), { status: 409, message: "conflict" });
  assert.equal(revision(), saved.revision);
  assert.deepEqual(list(assets), ["course.md", "shared.csv"]);
  assert.equal(read(assets + "/shared.csv"), "shared.csv");
  const backups = list(".homepage-backups");
  assert.equal(backups.length, 1);
  const backup = ".homepage-backups/" + backups[0] + "/";
  assert.equal(read(backup + script), before);
  assert.deepEqual(list(backup + assets), ["private.txt"]);
  assert.equal(read(backup + assets + "/private.txt"), "private.txt");
  const files = publicFiles(checkedExport(form(saved.data.resources)));
  assert.deepEqual(declarations(files.get(script)), {
    resourceCategories: { notes: resourceCategories.notes }, resourceTags: { topic: resourceTags.topic }, resources: kept
  });
  assert.equal(files.has(assets + "/private.txt"), false);
  assert.ok(files.has(assets + "/shared.csv") && files.has(assets + "/course.md"));
});

test("clearing all resources retires a shared file once but keeps the course syllabus", async t => {
  const { form, read, list, saveProject, checkedExport } = await fixture(t);
  const saved = await saveProject(form([]));
  assert.deepEqual(declarations(read(script)), { resourceCategories, resourceTags, resources: [] });
  assert.deepEqual(list(assets), ["course.md"]);
  assert.equal(read(assets + "/course.md"), "course.md");
  const backup = ".homepage-backups/" + list(".homepage-backups")[0] + "/" + assets;
  assert.deepEqual(list(backup), ["private.txt", "shared.csv"]);
  const files = publicFiles(checkedExport(form(saved.data.resources)));
  assert.deepEqual(declarations(files.get(script)), { resourceCategories: {}, resources: [] });
  assert.deepEqual([...files.keys()].filter(name => name.startsWith(assets + "/")), [assets + "/course.md"]);
});

test("a failure moving the last attachment restores earlier files and the original resource script", async t => {
  const { form, read, list, saveProject, revision } = await fixture(t, { broken: true });
  const before = revision();
  const source = read(script);
  await assert.rejects(saveProject(form([])), { status: 400, message: "invalid_file" });
  assert.equal(revision(), before);
  assert.equal(read(script), source);
  assert.deepEqual(list(assets), ["broken.pdf", "course.md", "private.txt", "shared.csv"]);
  for (const file of ["private.txt", "shared.csv", "course.md"]) assert.equal(read(assets + "/" + file), file);
});
