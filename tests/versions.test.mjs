import assert from "node:assert/strict";
import { test } from "node:test";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { publicFiles } from "../tools/export.mjs";

async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "homepage-versions-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = name => join(root, name);
  for (const name of ["tools", "content", "assets/resources"]) mkdirSync(path(name), { recursive: true });
  for (const name of ["tools/store.mjs", "tools/versions.mjs", "assets/resource-ids.js"]) {
    copyFileSync(new URL("../" + name, import.meta.url), path(name));
  }
  const store = await import(pathToFileURL(path("tools/store.mjs")));
  let data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url)));
  data.resources = [];
  data.profile.settings = { language: "zh", theme: "light", hidden: [] };
  for (const [name, bytes] of publicFiles(data)) {
    if (name.endsWith(".js") && bytes) writeFileSync(path(name), bytes);
  }
  const body = (rows = data.resources) => {
    const form = new FormData();
    form.set("revision", store.revision());
    form.set("data", JSON.stringify({ ...data, resources: rows }));
    form.set("changed", '["resources"]');
    return form;
  };
  const save = async (rows, upload) => {
    const form = body(rows);
    if (upload) {
      const key = rows[0].file;
      form.set(key, upload);
      if (data.resources[0]?.file) form.set("replace:" + key, data.resources[0].file);
    }
    const result = await store.saveProject(form);
    assert.equal(result.revision, store.revision());
    data = result.data;
    return data.resources[0];
  };
  const history = id => {
    const form = body();
    form.set("id", id);
    return store.versionHistory(form).history;
  };
  const restore = async (id, historyId) => {
    const form = body();
    form.set("id", id);
    form.set("historyId", historyId);
    data = (await store.restoreVersion(form)).data;
    return data.resources.find(row => row.id === id);
  };
  const output = rows => publicFiles(store.checkedExport(body(rows)));
  return { ...store, save, body, history, restore, output, path };
}

const note = { id: "note", kind: "text", title: { en: "Notes" }, text: { en: "Old body", zh: "此前正文" }, markdown: true };
const link = { id: "link", kind: "link", title: { zh: "外链" }, url: "https://example.org/first" };
const script = files => files.get("content/resources.js").toString();

test("timestamps are authoritative and stable across reordering, no-op saves and visibility changes", async t => {
  const f = await fixture(t);
  const forged = "2000-01-01T00:00:00.000Z";
  const row = await f.save([{ ...note, createdAt: forged, updatedAt: forged, publishedOn: "2024-02-29" }, link]);
  assert.notEqual(row.createdAt, forged);
  assert.equal(row.createdAt, row.updatedAt);
  assert.equal(row.version, "v1.0");
  assert.ok(Number.isFinite(Date.parse(row.createdAt)));
  await f.save([link, { ...row, createdAt: forged, updatedAt: forged }]);
  const publicRow = await f.save([{ ...row, historyPublic: true }, link]);
  assert.equal(publicRow.updatedAt, row.updatedAt);
  assert.equal(publicRow.createdAt, row.createdAt);
  assert.deepEqual(f.history("note"), []);
  const changed = await f.save([{ ...publicRow, title: { zh: "新标题" }, version: "2026 秋", versionNote: "第一行\n第二行" }, link]);
  assert.equal(changed.createdAt, row.createdAt);
  assert.ok(changed.updatedAt > row.updatedAt);
  assert.equal(changed.publishedOn, "2024-02-29");
  assert.equal(f.history("note").length, 1);
  assert.deepEqual(f.history("link"), []);
});

test("historical Markdown is private by default, published only by saved consent, and restored reversibly", async t => {
  const f = await fixture(t);
  const first = await f.save([{ ...note, version: "初稿", versionNote: "private note", publishedOn: "2025-07-01" }]);
  const current = await f.save([{ ...first, version: "v2", text: { zh: "更新" }, versionNote: "", publishedOn: "" }]);
  const [old] = f.history("note");
  assert.equal(old.version, "初稿");
  const hidden = f.output([{ ...current, historyPublic: true, history: [note] }]);
  assert.doesNotMatch(script(hidden), /history|Old body|此前正文|private note/);
  assert.doesNotMatch(f.previewHistory().source, /Old body/);
  const shared = await f.save([{ ...current, historyPublic: true }]);
  const published = script(f.output());
  assert.match(published, /Old body/);
  assert.match(published, /private note/);
  assert.doesNotMatch(published, /historyId|historyPublic|fileHash|\.homepage-history/);
  assert.match(f.previewHistory().source, /Old body/);
  const stale = f.body();
  const restored = await f.restore("note", old.historyId);
  assert.equal(restored.id, first.id);
  assert.equal(restored.createdAt, first.createdAt);
  assert.ok(restored.updatedAt > shared.updatedAt);
  assert.equal(restored.publishedOn, first.publishedOn);
  assert.deepEqual(restored.text, first.text);
  assert.equal(restored.markdown, true);
  assert.equal(restored.historyPublic, true);
  assert.equal(f.history("note")[0].version, "v2");
  await assert.rejects(f.saveProject(stale), { message: "conflict" });
  await f.save([{ ...restored, historyPublic: false }]);
  assert.doesNotMatch(script(f.output()), /history|更新/);
  assert.equal(f.history("note").length, 2);
});

test("file versions survive in-place and cross-format changes, with immutable isolated downloads", async t => {
  const f = await fixture(t);
  const row = { id: "guide", title: { en: "Guide" }, file: "upload:one" };
  const first = await f.save([row], new File(["AAA"], "one.txt"));
  const second = await f.save([{ ...first, file: "upload:two" }], new File(["BBB"], "two.txt"));
  assert.equal(second.file, first.file);
  assert.equal(second.version, first.version);
  assert.ok(second.updatedAt > first.updatedAt);
  const third = await f.save([{ ...second, version: "v1.1", file: "upload:three" }], new File(["CCC"], "data.csv"));
  assert.notEqual(third.file, first.file);
  assert.deepEqual(f.history("guide").map(entry => entry.filename), ["two.txt", "one.txt"]);
  const downloads = files => [...files].filter(([key]) => key.startsWith("assets/history/"));
  assert.equal(downloads(f.output()).length, 0);
  await f.save([{ ...third, historyPublic: true }]);
  const listed = downloads(f.output());
  assert.equal(listed.length, 2);
  assert.deepEqual(listed.map(([, read]) => read().toString()), ["BBB", "AAA"]);
  assert.ok(listed.every(([name]) => name.endsWith(".download")));
  assert.equal(f.previewHistory().downloads.size, 2);
  const restored = await f.restore(first.id, f.history(first.id)[1].historyId);
  assert.equal(readFileSync(f.path(restored.file), "utf8"), "AAA");
  assert.equal(restored.filename, "one.txt");
  assert.equal(restored.version, "v1.0");
  assert.equal(restored.createdAt, first.createdAt);
  assert.ok(f.output().has("r/guide.html"));
  assert.equal(f.history("guide")[0].filename, "data.csv");
  await f.save([{ ...restored, historyPublic: false }]);
  assert.equal(downloads(f.output()).length, 0);
  assert.equal(f.previewHistory().downloads.size, 0);
  assert.doesNotMatch(script(f.output()), /\.bin|assets\/history|two.txt|data.csv/);
});

test("an archive cannot be restored under a different ID and deleted entries disappear", async t => {
  const f = await fixture(t);
  await f.save([link, note]);
  const current = await f.save([{ ...link, url: "https://example.org/new" }, note]);
  const [old] = f.history(link.id);
  await assert.rejects(f.restore(note.id, old.historyId), { message: "missing_history" });
  await assert.rejects(f.restore(link.id, "../private"), { message: "missing_history" });
  const restored = await f.restore(link.id, old.historyId);
  assert.equal(restored.url, link.url);
  assert.equal(f.history(link.id)[0].url, current.url);
  await f.save([note]);
  assert.throws(() => f.history(link.id), { message: "missing_history" });
  assert.ok(!f.output().has("r/link.html"));
});

test("invalid dates, metadata and corrupt attachments fail before altering the current resource", async t => {
  const f = await fixture(t);
  const row = await f.save([{ id: "a", title: { en: "A" }, file: "upload:a" }], new File(["old"], "a.txt"));
  for (const publishedOn of ["2025-02-29", "2026-13-01", "2024-04-31", true]) {
    await assert.rejects(f.save([{ ...row, publishedOn }]), { message: "invalid_date" });
  }
  for (const patch of [{ version: "\n" }, { version: "x".repeat(49) }, { versionNote: 7 }, { historyPublic: "true" }]) {
    await assert.rejects(f.save([{ ...row, ...patch }]), { message: "invalid_version" });
  }
  const next = await f.save([{ ...row, file: "upload:b" }], new File(["new"], "a.txt"));
  const before = f.revision();
  const bucket = f.path(".homepage-history/" + readdirSync(f.path(".homepage-history"))[0]);
  const blob = readdirSync(bucket).find(n => n.endsWith(".bin"));
  writeFileSync(join(bucket, blob), "damaged");
  await assert.rejects(f.restore(row.id, f.history(row.id)[0].historyId), { message: "history_unavailable" });
  assert.equal(f.revision(), before);
  assert.equal(readFileSync(f.path(next.file), "utf8"), "new");
  assert.equal(f.history(row.id).length, 1);
});
