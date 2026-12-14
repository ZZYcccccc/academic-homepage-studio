import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import transfer from "../tools/resource-transfer.js";

const blank = () => ({
  resourceCategories: { other: { zh: "其他" } }, resourceTags: {}, resources: []
});
const sample = () => ({
  resourceCategories: { other: { zh: "其他" }, data: { zh: "数据", icon: "🗂️" } },
  resourceTags: { note: { zh: "笔记", en: "Notes" }, stats: { en: "Statistics" } },
  resources: [
    { kind: "text", title: { zh: "草稿", en: "Draft", internal: "PRIVATE" }, markdown: true,
      text: { en: "# Details\n\n$x^2$ <code>", zh: "内容" }, category: "data", tags: ["note", "stats"],
      description: { zh: "描述" }, version: "v2", publishedOn: "2024-02-29", pinned: true, status: "draft",
      keywords: "Foobar", versionNote: "更新", history: [{ note: "PRIVATE" }], historyPublic: true, id: "PRIVATE" },
    { kind: "link", title: { en: "Article" }, status: "archived", url: "https://example.org/#page" },
    { kind: "file", file: "assets/resources/xyz.download", filename: "附件.txt", title: { zh: "文件" } },
    { file: "assets/resources/PRIVATE", status: "trashed" }
  ]
});
const content = Uint8Array.from({ length: 70001 }, (_, i) => i % 256);

test("transfer round-trip stages fresh private copies with original content, metadata and bytes", async () => {
  const source = sample(), before = structuredClone(source);
  const json = await transfer.pack(source, async item => {
    assert.equal(item.file, source.resources[2].file);
    return content;
  });
  assert.deepEqual(source, before);
  assert.doesNotMatch(json, /PRIVATE|history|assets\/|xyz\.download/);
  assert.deepEqual(JSON.parse(json).resources.map(row => row.status), ["draft", "archived", "published"]);
  const result = transfer.unpack(json, source);
  assert.deepEqual(source, before);
  assert.deepEqual(result.resourceCategories, source.resourceCategories);
  assert.deepEqual(result.resourceTags, source.resourceTags);
  const [note, link, file] = result.resources;
  for (const key of ["text", "version", "versionNote", "publishedOn", "pinned", "description", "markdown",
    "category", "tags", "keywords"]) assert.deepEqual(note[key], source.resources[0][key]);
  assert.equal(link.url, source.resources[1].url);
  assert.equal(file.bytes, content.length);
  assert.equal(result.files.get(file.file).name, "附件.txt");
  assert.deepEqual(new Uint8Array(await result.files.get(file.file).arrayBuffer()), content);
  assert.equal(new Set(result.resources.map(item => item.id)).size, 3);
  assert.ok(result.resources.every(row => row.status === "draft" && row.id && !row.historyPublic && !row.history));
  assert.notEqual(transfer.unpack(json, source).resources[0].id, note.id);
});

test("deduplicate shared bytes, retain different filenames, and never fetch a remote attachment", async () => {
  const data = blank();
  const shared = "upload:test";
  data.resources = [shared, shared, "assets/resources/copy.download", "example:item.md",
    "https://example.org/test.pdf"].map((file, index) => ({
    file, filename: index < 3 ? "source.js" : "item.md", title: { zh: "文档" }
  }));
  const read = [];
  const json = await transfer.pack(data, ({ file }) => {
    read.push(file);
    return content;
  });
  assert.deepEqual(read, [shared, "assets/resources/copy.download", "example:item.md"]);
  assert.equal(JSON.parse(json).attachments.length, 1);
  const { resources, files } = transfer.unpack(json, data);
  assert.equal(files.size, 2);
  assert.ok(resources.slice(0, 3).every(row => row.file === resources[0].file));
  assert.equal(files.get(resources[0].file).type, "application/octet-stream");
  assert.equal(files.get(resources[3].file).name, "item.md");
  assert.equal(resources[4].kind, "link");
  assert.equal(resources[4].url, data.resources[4].file);
});

test("title-only, body-only and URL-only private drafts survive transfer", async () => {
  const data = blank();
  data.resources = [
    { kind: "text", title: { zh: "待填写" } }, { kind: "text", text: { en: "First idea" } },
    { kind: "link", title: { en: "Reference" } }, { kind: "link", url: "https://example.com" }
  ].map(item => ({ ...item, status: "draft" }));
  const { resources: rows } = transfer.unpack(await transfer.pack(data), data);
  assert.equal(rows.length, 4);
  assert.equal(rows[0].title.zh, "待填写");
  assert.equal(rows[1].text.en, "First idea");
  assert.equal(rows[2].url, "");
  assert.equal(rows[3].url, "https://example.com");
});

test("merge bilingual names, remap ID collisions and leave local labels untouched", async () => {
  const local = blank();
  local.resourceTags = { existing: { zh: "ＮＯＴＥＳ" }, stats: { en: "Different" } };
  local.resourceCategories.data = { zh: "代码" };
  const before = structuredClone(local);
  const json = await transfer.pack(sample(), () => new Uint8Array());
  const merged = transfer.unpack(json, local);
  const row = merged.resources[0];
  assert.equal(row.tags[0], "existing");
  assert.notEqual(row.tags[1], "stats");
  assert.equal(merged.resourceTags[row.tags[1]].en, "Statistics");
  assert.notEqual(row.category, "data");
  assert.equal(merged.resourceCategories[row.category].zh, "数据");
  assert.equal(merged.resourceCategories.data.zh, "代码");
  assert.deepEqual(local, before);
  const again = transfer.unpack(json, merged).resources[0];
  assert.equal(again.category, row.category);
  assert.deepEqual(again.tags, row.tags);
  local.resourceTags.second = { zh: "笔记" };
  assert.throws(() => transfer.unpack(json, local), /两个已有标签/);
});

test("reject path references, unknown fields, broken labels and damaged JSON before staging", async () => {
  const dest = blank(), json = await transfer.pack(sample(), () => content);
  const invalid = edit => {
    const packet = JSON.parse(json);
    edit(packet);
    assert.throws(() => transfer.unpack(JSON.stringify(packet), dest));
    assert.deepEqual(dest, blank());
  };
  assert.throws(() => transfer.unpack("const resources = [];", dest));
  invalid(data => data.version++);
  invalid(data => { data.resourceCategories["prototype"] = { zh: "Unsafe" }; });
  invalid(data => { data.resourceTags = JSON.parse('{"__proto__":{"en":"Unsafe"}}'); });
  invalid(data => { data.attachments[0] = "a*!!"; });
  invalid(data => { data.attachments.push("Zg=="); });
  for (const patch of [{ historyPublic: true }, { id: "existing" }, { status: "trashed" },
    { kind: "file" }, { title: { zh: [], en: "test" } }, { publishedOn: "2023-02-29" },
    { category: "missing" }, { tags: ["missing"] }, { tags: ["note", "note"] }]) {
    invalid(data => Object.assign(data.resources[0], patch));
  }
  for (const url of ["javascript:alert(1)", "https://user:pass@example.org", "file:///tmp/test", "//example.org"]) {
    invalid(data => { data.resources[1].url = url; });
  }
  for (const patch of [{ attachment: -1 }, { attachment: 1 }, { file: "assets/uploads/local" },
    { filename: "/tmp/a" }, { filename: "..\\file" }, { filename: "C:relative" }]) {
    invalid(data => Object.assign(data.resources[2], patch));
  }
  await assert.rejects(transfer.pack(sample(), () => { throw Error("missing"); }), /无法读取附件/);
});

test("the bundled example document and media files round-trip without their source paths", async () => {
  const data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url)));
  const read = row => readFileSync(new URL("../tools/example/resources/" + row.file.split("/").pop(), import.meta.url));
  const json = await transfer.pack(data, read);
  assert.doesNotMatch(json, /assets\/resources\//);
  const { resources, files } = transfer.unpack(json, blank());
  for (const [index, row] of resources.entries()) {
    if (row.file) assert.deepEqual(Buffer.from(await files.get(row.file).arrayBuffer()), read(data.resources[index]));
  }
});
