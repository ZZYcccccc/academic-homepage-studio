import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { publicFiles } from "../tools/export.mjs";

const script = "content/resources.js";
const file = { id: "file", title: { en: "File" }, file: "assets/resources/test.txt", category: "other" };
const note = { kind: "text", id: "note", title: { zh: "笔记" }, text: { zh: "正文" }, category: "other" };
const other = { zh: "其他" };
const declarations = source => Object.fromEntries(Array.from(
  source.matchAll(/^const (\w+) = ([\s\S]*?);$/gm), ([, key, value]) => [key, JSON.parse(value)]));

async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "homepage-tags-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  for (const name of ["tools", "content", "assets/resources"]) mkdirSync(path(name), { recursive: true });
  copyFileSync(new URL("../assets/resource-ids.js", import.meta.url), path("assets/resource-ids.js"));
  copyFileSync(new URL("../tools/versions.mjs", import.meta.url), path("tools/versions.mjs"));
  copyFileSync(new URL("../tools/store.mjs", import.meta.url), path("tools/store.mjs"));
  const store = await import(pathToFileURL(path("tools/store.mjs")).href);
  const data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url), "utf8"));
  data.resourceCategories = { other: { ...other } };
  data.resources = structuredClone([file, note]);
  delete data.resourceTags;
  for (const [name, bytes] of publicFiles(data)) {
    if (name.endsWith(".js") && bytes) writeFileSync(path(name), bytes);
  }
  writeFileSync(path(file.file), "original");
  const form = (changed, patch) => new URLSearchParams({
    revision: store.revision(), changed: JSON.stringify(changed), data: JSON.stringify({ ...data, ...patch })
  });
  return { ...store, data, path, form, read: () => readFileSync(path(script), "utf8") };
}

test("first tag save appends a registry without disturbing legacy declarations or comments", async t => {
  const { data, path, form, read, saveProject } = await fixture(t);
  const original = "// Categories\n" + read().replace("const resources", "// Resources\nconst resources")
    + "// const resourceTags = {}; (example)";
  writeFileSync(path(script), original);
  await saveProject(form(["resources"]));
  assert.equal(read(), original);
  data.resourceTags = { "tag-ai": { zh: " AI ", en: "ＡＩ" } };
  await assert.rejects(saveProject(form(["resources"], { resources: [{ ...note, tags: ["tag-ai"] }] })),
    { status: 400, message: "invalid_data" });
  assert.equal(read(), original);
  await saveProject(form(["resourceTags"]));
  assert.ok(read().startsWith(original + "\n"));
  assert.deepEqual(declarations(read()).resourceTags, { "tag-ai": { zh: "AI", en: "ＡＩ" } });
  data.resources[0].tags = data.resources[1].tags = ["tag-ai"];
  data.resourceCategories.other.icon = " 🧑‍🎓 ";
  await saveProject(form(["resourceCategories", "resources"]));
  const saved = declarations(read());
  assert.deepEqual(saved.resourceCategories.other, { ...other, icon: "🧑‍🎓" });
  const content = rows => rows.map(({ createdAt, updatedAt, version, ...rest }) => rest);
  assert.deepEqual(content(saved.resources), data.resources);
  data.resourceTags["tag-ai"] = { zh: "人工智能" };
  await saveProject(form(["resourceTags"]));
  assert.deepEqual(declarations(read()), { ...saved, resourceTags: data.resourceTags });
  data.resourceTags = {};
  data.resources = [file, note];
  await saveProject(form(["resourceTags", "resources"]));
  const after = declarations(read());
  assert.deepEqual({ ...after, resources: content(after.resources) }, { ...saved, resourceTags: {}, resources: data.resources });
  assert.equal(readFileSync(path(file.file), "utf8"), "original");
});

test("exports keep referenced tags for files and text and omit unused or hidden labels", async t => {
  const { data, form, path, read, saveProject, checkedExport } = await fixture(t);
  const shared = { zh: "实验", en: "Experiments" };
  const tags = { shared, notes: { zh: "摘要" }, dataset: { en: "Data" } };
  data.resourceTags = { ...tags, shared: { ...shared, draft: "private" }, unused: { zh: "未公开" } };
  data.resourceCategories.other.icon = "🗂️";
  data.resources[0].tags = ["dataset", "shared"];
  data.resources[1].tags = ["shared", "notes"];
  const build = () => publicFiles(checkedExport(form([]))).get(script).toString();
  const published = build();
  assert.deepEqual(declarations(published), { resourceCategories: data.resourceCategories, resourceTags: tags, resources: data.resources });
  // The exported script places tags before resources. Its order must also survive a save.
  writeFileSync(path(script), published);
  const renamed = { ...tags, notes: { zh: "写作" } };
  await saveProject(form(["resourceTags"], { resourceTags: renamed }));
  assert.equal(read(), published.replace("摘要", "写作"));
  data.profile.settings = { language: "zh", theme: "light", hidden: ["resources"] };
  assert.deepEqual(declarations(build()), { resourceCategories: {}, resources: [] });
});

test("invalid labels, icons and tag references are rejected before saving or exporting", async t => {
  const { data, form, revision, saveProject, checkedExport } = await fixture(t);
  const before = revision();
  const id = "a".repeat(64);
  data.resourceTags = { [id]: { zh: "图".repeat(64) } };
  data.resourceCategories.other.icon = "📋".repeat(12);
  data.resources[0].tags = [id];
  assert.doesNotThrow(() => checkedExport(form([])));
  const invalid = [
    ...[null, [], { a: {} }, { a: { en: " " } }, { a: { zh: 3 } }, { a: { en: "a\nb" } },
      { a: { en: "a".repeat(65) } }, { a: { zh: "地图", en: "Map" }, b: { zh: " ＭＡＰ " } },
      ...["", "1a", "a.b", "ABC", "a b", id + "a", "constructor", "__proto__", "prototype"]
        .map(key => ({ [key]: { en: "Test" } }))
    ].map(resourceTags => ({ resourceTags, resources: [file] })),
    ...[null, 1, "a\nb", "\x7f", "📋".repeat(13)].map(icon => ({ resourceCategories: { other: { ...other, icon } } })),
    ...[file, note].flatMap(item => [null, id, [id, id], [7], ["missing"], ["constructor"]]
      .map(tags => ({ resources: [{ ...item, tags }] })))
  ];
  for (const patch of invalid) {
    const payload = form(["resources", "resourceTags", "resourceCategories"], patch);
    const error = { status: 400, message: "invalid_data" };
    await assert.rejects(saveProject(payload), error);
    assert.throws(() => checkedExport(payload), error);
    assert.equal(revision(), before);
  }
});
