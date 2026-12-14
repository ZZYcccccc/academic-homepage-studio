import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Writable } from "node:stream";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import ids from "../assets/resource-ids.js";
import { publicFiles } from "../tools/export.mjs";
import { pagesBase } from "../tools/share.mjs";

const site = pagesBase("Example/Research-Lab");
const source = name => new URL("../" + name, import.meta.url);

function sample() {
  const data = JSON.parse(readFileSync(source("tools/example/data.json")));
  delete data.resources[0].id; // Pre-permalink attachment.
  data.resources.find(row => row.file?.endsWith(".md")).kind = "file";
  data.resources.push(
    { kind: "text", id: "讲义/A & B?#", title: { zh: "讲义" }, text: { zh: "正文" } },
    { kind: "link", id: "reference", title: { en: "Reference" }, url: "https://example.org/" },
    { kind: "text", id: "private-note", status: "draft", title: { en: "Unpublished" }, text: { zh: "秘密" } }
  );
  return data;
}

// Use the packaged demo attachments, never the working project's upload folders.
async function exported(t, data) {
  const root = mkdtempSync(join(tmpdir(), "homepage-static-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const expected = publicFiles(data, site);
  const copy = (name, from = name) => {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    copyFileSync(source(from), join(root, name));
  };
  for (const [name, bytes] of expected) {
    if (bytes === null) copy(name, name.replace(/^assets\/resources\//, "tools/example/resources/"));
  }
  for (const name of ["export", "share", "share-image", "store", "versions"]) copy("tools/" + name + ".mjs");
  const { exportSite } = await import(pathToFileURL(join(root, "tools/export.mjs")));
  const chunks = [];
  const response = new Writable({ write(chunk, _, done) { chunks.push(chunk); done(); } });
  response.writeHead = status => assert.equal(status, 200);
  await exportSite(response, data, site);
  const zip = Buffer.concat(chunks);
  const files = new Map();
  // Local ZIP headers for stored entries. export.test.mjs checks the central directory.
  for (let at = 0; zip.readUInt32LE(at) === 0x04034b50;) {
    assert.equal(zip.readUInt16LE(at + 8), 0);
    const end = at + 30 + zip.readUInt16LE(at + 26);
    const start = end + zip.readUInt16LE(at + 28);
    const name = zip.toString("utf8", at + 30, end);
    at = start + zip.readUInt32LE(at + 18);
    files.set(name, zip.subarray(start, at));
  }
  assert.deepEqual([...files.keys()].sort(), [...expected.keys()].sort());
  return files;
}

test("a real ZIP resolves its entire page shell and lazy assets below a Pages project path", async t => {
  const data = sample();
  const files = await exported(t, data);
  const resolve = (href, base) => {
    const url = new URL(href, base);
    assert.ok(url.href.startsWith(site), href + " escaped the project");
    const key = decodeURIComponent(url.pathname.slice(new URL(site).pathname.length));
    assert.ok(files.get(key)?.length, url.href);
    return key;
  };
  assert.ok(files.has(".nojekyll"));
  assert.match(files.get("404.html").toString(), /href="https:\/\/example\.github\.io\/Research-Lab\/#resources"/);
  for (const [name, bytes] of files) {
    assert.doesNotMatch(name, /(^|\/)(tools|\.homepage-[^/]+)\/|private-note/);
    if (name.endsWith(".css")) {
      for (const [, ref] of bytes.toString().matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        if (!ref.startsWith("data:")) resolve(ref, site + name);
      }
    }
    if (name !== "index.html" && !name.startsWith("r/")) continue;
    const html = bytes.toString();
    const base = new URL(html.match(/<base href="([^"]+)"/)?.[1] || ".", site + name);
    assert.equal(base.href, site);
    for (const [, ref] of html.matchAll(/<(?:script|link)\b[^>]* (?:src|href)="([^"]+)"/g)) resolve(ref, base);
    if (name.startsWith("r/")) {
      assert.equal(html.match(/property="og:url" content="([^"]+)"/)[1], site + name);
      resolve(html.match(/property="og:image" content="([^"]+)"/)[1], base);
    }
  }
  for (const path of ["katex/katex.min.js", "katex/katex.min.css", "pdf-search.js", "pdfjs/pdf.min.js",
    "pdfjs/pdf.worker.min.js", "pdfjs/cmaps.bin", "pdfjs/standard_fonts.bin", "pdfjs/wasm.bin"]) {
    resolve(path, site + "assets/");
  }
  const sourceData = files.get("content/resources.js").toString();
  const offline = runInNewContext(sourceData + "\n typeof offlineMarkdown === 'undefined' ? {} : offlineMarkdown");
  for (const row of data.resources) {
    if (row.file) assert.deepEqual(files.get(row.file), readFileSync(source(row.file.replace(/^assets\//, "tools/example/"))));
    if (row.file?.endsWith(".md")) assert.ok(offline[row.file] === files.get(row.file).toString(), row.file);
  }
  assert.doesNotMatch(sourceData, /private-note|秘密/);
});

// Observe the first history write from the actual site router, before any rendering.
function destination(files, url, baseURI) {
  const element = { addEventListener() {}, prepend() {} };
  const window = { addEventListener() {} };
  window.top = window;
  const document = { ...element, baseURI, createElement: () => element, querySelector: () => element, querySelectorAll: () => [] };
  const done = Symbol();
  let address;
  const history = { replaceState(_, __, href) { address = href; throw done; } };
  const code = ["content.js", "content/resources.js", "assets/resource-ids.js", "site.js"]
    .map(name => files.get(name) || readFileSync(source(name))).join("\n");
  assert.throws(() => runInNewContext(code, {
    URL, window, document, history, location: new URL(url), performance, ResizeObserver: class { observe() {} }
  }), error => error === done);
  return address;
}

test("legacy hash URLs and direct detail URLs lead to the same exported page after edits", () => {
  const data = sample();
  const rows = ids.ensure(data.resources);
  const original = publicFiles(data, site);
  rows.reverse();
  for (const row of rows) {
    row.title = { en: "Revised" };
    row.category = "other";
  }
  const updated = publicFiles(data, site);
  for (const row of rows.filter(row => !row.status)) {
    const path = ids.path(row.id);
    assert.ok(original.has(path) && updated.has(path));
    const hash = "#resources/" + encodeURIComponent(row.id);
    assert.equal(destination(updated, site + hash, site), site + path);
    assert.equal(destination(updated, site + path, site), site + path);
    const offline = "file:///preview/index.html" + hash;
    assert.equal(destination(updated, offline, offline), offline);
  }
});
