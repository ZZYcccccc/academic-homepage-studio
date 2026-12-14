import assert from "node:assert/strict";
import { test } from "node:test";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Writable } from "node:stream";
import { pathToFileURL } from "node:url";

const shell = [
  "assets/resource-ids.js", "assets/qrcode.js", "assets/qrcode-LICENSE.txt", "assets/share.js", "assets/share.css",
  "index.html", "site.js", "style.css", "LICENSE", "assets/avatar.svg", "assets/roboto.css",
  "assets/roboto-LICENSE.txt", "assets/social-icons.js", "assets/simple-icons-LICENSE.md",
  "assets/resource-types.js", "assets/markdown.css", "assets/marked.umd.js", "assets/marked-LICENSE.md",
  "assets/math.js", "assets/katex/katex.min.js", "assets/katex/katex.min.css", "assets/katex/LICENSE.txt",
  "assets/pdf-reader.css", "assets/pdf-reader.js", "assets/pdf-search.js",
  "assets/pdfjs/pdf.min.js", "assets/pdfjs/pdf.worker.min.js", "assets/pdfjs/LICENSE.txt",
  "assets/pdfjs/cmaps.bin", "assets/pdfjs/standard_fonts.bin", "assets/pdfjs/wasm.bin"
];

async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "homepage-export-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of [...shell, "tools/store.mjs", "tools/versions.mjs", "tools/export.mjs", "tools/share.mjs", "tools/share-image.mjs"]) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    copyFileSync(new URL("../" + name, import.meta.url), join(root, name));
  }
  const { exportSite } = await import(pathToFileURL(join(root, "tools/export.mjs")).href);
  const data = {
    profile: { settings: { hidden: ["teaching", "students", "news"] } },
    education: [], experience: [], socialLinks: {}, paperSearch: {},
    studentGroups: [{ title: { zh: "PRIVATE" } }], newsItems: [{ body: { en: "PRIVATE" } }],
    teaching: [{ courses: [{ syllabus: "assets/PRIVATE.pdf" }] }],
    publications: [{ url: "https://example.com", pdf: "assets/paper.pdf", code: "./assets/代码.zip" }],
    resources: [{ id: "course", category: "test", file: "assets/%E4%BB%A3%E7%A0%81.zip?download=1#test" }],
    resourceCategories: { test: { zh: "课程资料" }, unused: { zh: "PRIVATE" } }
  };
  const chunks = [];
  const res = new Writable({ write(chunk, _, done) { chunks.push(chunk); done(); } });
  res.writeHead = (status, headers) => {
    assert.equal(status, 200);
    res.headers = headers;
  };
  return { root, data, res, exportSite, bytes: () => Buffer.concat(chunks) };
}

// Read stored entries using their central-directory offsets, like an unzip utility.
function unpack(zip) {
  const files = new Map();
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  let at = zip.readUInt32LE(end + 16);
  assert.equal(at + zip.readUInt32LE(end + 12), end);
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    assert.equal(zip.readUInt32LE(at), 0x02014b50);
    assert.equal(zip.readUInt16LE(at + 8), 0x0800);
    assert.equal(zip.readUInt16LE(at + 10), 0);
    const local = zip.readUInt32LE(at + 42);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    assert.deepEqual(zip.subarray(local + 4, local + 30), zip.subarray(at + 6, at + 32));
    const len = zip.readUInt16LE(at + 28);
    const name = zip.toString("utf8", at + 46, at + 46 + len);
    const start = local + 30 + len;
    assert.equal(name, zip.toString("utf8", local + 30, start));
    assert.ok(!files.has(name));
    if (name === "assets/代码.zip") assert.equal(zip.readUInt32LE(at + 16), 0xcbf43926);
    files.set(name, zip.subarray(start, start + zip.readUInt32LE(at + 24)));
    at += 46 + len;
  }
  assert.equal(at, end);
  return files;
}

test("ZIP keeps a literal Markdown snapshot for offline viewing and preserves the original download", async t => {
  const { root, data, res, exportSite, bytes } = await fixture(t);
  data.publications = [];
  const note = "# Math\n\n$E=mc^2$\n\n</script>\n\\alpha\n";
  data.resources = [
    { id: "notes", file: "assets/notes.download", filename: "notes.md" },
    { id: "large", file: "assets/large.md" }
  ];
  writeFileSync(join(root, "assets/notes.download"), note);
  writeFileSync(join(root, "assets/large.md"), "x".repeat(256 * 1024 + 1));
  await exportSite(res, data);
  const files = unpack(bytes());
  assert.equal(files.get("assets/notes.download").toString(), note);
  const source = files.get("content/resources.js").toString();
  const snapshot = JSON.parse(source.split("const offlineMarkdown = ")[1].trim().slice(0, -1));
  assert.deepEqual(snapshot, { "assets/notes.download": note });
});

test("export only shown sections and explicitly referenced files, including UTF-8 names", async t => {
  const { root, data, res, exportSite, bytes } = await fixture(t);
  const paper = Buffer.alloc(180000, 0x42);
  writeFileSync(join(root, "assets/paper.pdf"), paper);
  writeFileSync(join(root, "assets/代码.zip"), "123456789");
  writeFileSync(join(root, "assets/unlisted.txt"), "PRIVATE");
  await exportSite(res, data);
  const zip = bytes();
  assert.equal(res.headers["Content-Type"], "application/zip");
  assert.equal(Number(res.headers["Content-Length"]), zip.length);
  assert.equal(zip.includes("PRIVATE"), false);
  const files = unpack(zip);
  assert.deepEqual([...files.keys()].sort(), [
    ...shell, ".nojekyll", "404.html", "r/course.html", "assets/share/course.png", "content.js", "content/news.js", "content/publications.js",
    "content/resources.js", "assets/代码.zip", "assets/paper.pdf"
  ].sort());
  assert.deepEqual(files.get("assets/paper.pdf"), paper);
  assert.match(files.get("LICENSE").toString(), /^MIT License\r?\n/);
  assert.equal(files.get("assets/代码.zip").toString(), "123456789");
  assert.match(files.get("content/resources.js").toString(), /课程资料/);
  assert.match(files.get("content.js").toString(), /const teaching = \[\];/);
  assert.equal(data.teaching.length, 1);
});

test("hidden sections do not require their attachments or expose category names", async t => {
  const { data, res, exportSite, bytes } = await fixture(t);
  data.profile.settings.hidden.push("resources", "research");
  await exportSite(res, data);
  const files = unpack(bytes());
  assert.equal(files.get("content/resources.js").toString(), "const resourceCategories = {};\n\nconst resources = [];\n");
  assert.match(files.get("content/publications.js").toString(), /const publications = \[\];/);
});

test("reject missing, private, unsafe and linked paths before sending any bytes", async t => {
  const { root, data, res, exportSite, bytes } = await fixture(t);
  data.publications = [];
  writeFileSync(join(root, "assets/.hidden"), "PRIVATE");
  symlinkSync(join(root, "tools"), join(root, "assets/linked"), "junction");
  for (const file of ["assets/missing", "assets/.hidden", "assets/%2e%2e/index.html",
    "tools/store.mjs", "assets/linked/store.mjs", "assets/%5c..%5cindex.html"]) {
    data.resources[0].file = file;
    await assert.rejects(exportSite(res, data), { message: "missing_asset", status: 400 });
    assert.equal(res.headers, undefined);
    assert.equal(bytes().length, 0);
  }
});
