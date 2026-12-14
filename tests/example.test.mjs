import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "homepage-example-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  for (const name of ["assets/resource-ids.js", "tools/store.mjs", "tools/versions.mjs", "tools/example"]) {
    cpSync(new URL("../" + name, import.meta.url), path(name), { recursive: true });
  }
  // The working site may already be personalized. Start with independent content.
  mkdirSync(path("content"));
  mkdirSync(path("assets/resources"), { recursive: true });
  writeFileSync(path("content.js"), [
    'const profile = { name: { zh: "测试用户" }, bio: { zh: [] } };',
    "const education = [];", "const experience = [];", "const socialLinks = {};",
    "const teaching = [];", "const studentGroups = [];"
  ].join("\n"));
  writeFileSync(path("content/publications.js"), "const paperSearch = {};\nconst publications = [];");
  writeFileSync(path("content/news.js"), "const newsItems = [];");
  writeFileSync(path("content/resources.js"), 'const resourceCategories = { other: { zh: "其他" } };\nconst resources = [];');
  const pack = JSON.parse(readFileSync(path("tools/example/data.json"), "utf8"));
  const original = file => path("tools/example/resources/" + basename(file));
  const { exampleDraft, revision, saveProject } = await import(pathToFileURL(path("tools/store.mjs")).href);
  const before = revision();
  const save = data => saveProject(new URLSearchParams({
    data: JSON.stringify(data), changed: JSON.stringify(Object.keys(data)), revision: before
  }));
  function unchanged() {
    assert.equal(revision(), before);
    assert.deepEqual(readdirSync(path("assets/resources")), []);
    assert.equal(existsSync(path(".homepage-backups")), false);
  }
  return { path, pack, original, exampleDraft, revision, save, unchanged };
}

test("stage the original files without writing and restore missing attachments only on save", async t => {
  const { path, pack, original, exampleDraft, revision, save, unchanged } = await fixture(t);
  const { data, files } = exampleDraft();
  const attachments = pack.resources.filter(item => item.file);
  assert.ok(attachments.length > 0);
  assert.equal(Object.keys(files).length, attachments.length);
  assert.deepEqual(data.resources.filter(item => item.kind === "link"), pack.resources.filter(item => item.kind === "link"));
  for (const { file, bytes } of attachments) {
    const content = readFileSync(original(file));
    assert.equal(content.length, bytes);
    assert.equal(files["example:" + basename(file)], content.toString("base64"));
  }
  unchanged();
  const result = await save(data);
  assert.equal(result.revision, revision());
  const resources = result.data.resources.map(({ createdAt, updatedAt, version, ...row }) => {
    assert.ok(Number.isFinite(Date.parse(createdAt)));
    assert.equal(updatedAt, createdAt);
    assert.equal(version, "v1.0");
    return row;
  });
  assert.deepEqual({ ...result.data, resources }, pack);
  assert.ok(readFileSync(path("content.js"), "utf8").includes(pack.profile.name.zh));
  for (const { file } of attachments) {
    assert.deepEqual(readFileSync(path(file)), readFileSync(original(file)));
  }
  assert.deepEqual(exampleDraft(), { data: pack, files: {} });
});

test("preserve a different user file with the same name and byte count", async t => {
  const { path, pack, original, exampleDraft, save } = await fixture(t);
  const { file } = pack.resources[0];
  const userFile = readFileSync(original(file));
  userFile[0] ^= 1;
  writeFileSync(path(file), userFile);
  const { data } = await save(exampleDraft().data);
  const restored = data.resources[0];
  assert.notEqual(restored.file, file);
  assert.equal(restored.filename, basename(file));
  assert.deepEqual(readFileSync(path(file)), userFile);
  assert.deepEqual(readFileSync(path(restored.file)), readFileSync(original(file)));
});

test("reject a truncated example attachment or invalid manifest without changing the site", async t => {
  const { path, pack, original, exampleDraft, unchanged } = await fixture(t);
  const error = { message: "example_unavailable", status: 400 };
  const attachment = original(pack.resources.findLast(item => item.file).file);
  const bytes = readFileSync(attachment);
  writeFileSync(attachment, bytes.subarray(1));
  assert.throws(exampleDraft, error);
  unchanged();
  writeFileSync(attachment, bytes);
  writeFileSync(path("tools/example/data.json"), "{}");
  assert.throws(exampleDraft, error);
  unchanged();
});
