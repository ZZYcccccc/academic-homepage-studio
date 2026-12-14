import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { publicFiles } from "../tools/export.mjs";

test("save and export education with optional bilingual locations and minors", async t => {
  const root = mkdtempSync(join(tmpdir(), "homepage-education-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  mkdirSync(path("tools"));
  mkdirSync(path("content"));
  mkdirSync(path("assets"));
  copyFileSync(new URL("../assets/resource-ids.js", import.meta.url), path("assets/resource-ids.js"));
  copyFileSync(new URL("../tools/versions.mjs", import.meta.url), path("tools/versions.mjs"));
  copyFileSync(new URL("../tools/store.mjs", import.meta.url), path("tools/store.mjs"));
  const { saveProject, checkedExport, revision } = await import(pathToFileURL(path("tools/store.mjs")).href);
  const data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url), "utf8"));
  for (const [name, bytes] of publicFiles(data)) {
    if (name.endsWith(".js") && bytes) writeFileSync(path(name), bytes);
  }

  const legacy = { institution: { en: "Example University" }, degree: { en: "B.S." } };
  const education = [
    legacy,
    { ...legacy, location: { zh: "", en: "" }, minor: { zh: "", en: "" } },
    { ...legacy, location: { zh: "上海，中国", en: "Shanghai, China" }, minor: { zh: "经济学", en: "Economics" } },
    { ...legacy, location: { en: "London, UK" } },
    { ...legacy, minor: { zh: "统计学" } }
  ];
  const form = entries => new URLSearchParams({
    revision: revision(), changed: '["education"]', data: JSON.stringify({ ...data, education: entries })
  });
  const readEntries = script => JSON.parse(script.toString().match(/^const education = (.*?);$/ms)[1]);
  await saveProject(form(education));
  assert.deepEqual(readEntries(readFileSync(path("content.js"))), education);
  const files = publicFiles(checkedExport(form(education)));
  assert.deepEqual(readEntries(files.get("content.js")), education);

  const saved = revision();
  for (const invalid of [{ location: "London" }, { minor: { en: "Economics", zh: 1 } }]) {
    const payload = form([{ ...legacy, ...invalid }]);
    const error = { message: "invalid_data", status: 400 };
    await assert.rejects(saveProject(payload), error);
    assert.throws(() => checkedExport(payload), error);
    assert.equal(revision(), saved);
  }
});
