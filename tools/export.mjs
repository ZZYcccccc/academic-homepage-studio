// Build a public copy without evaluating the content scripts or walking the project tree.
import { randomUUID } from "node:crypto";
import { createReadStream, readFileSync } from "node:fs";
import { open, readFile, stat, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import zlib from "node:zlib";
import { existing, fail, published, stringifyContent } from "./store.mjs";
import ids from "../assets/resource-ids.js";
import types from "../assets/resource-types.js";
import { addSharePages } from "./share.mjs";

const required = [
  "assets/resource-ids.js", "assets/share.js", "assets/share.css", "assets/qrcode.js", "assets/qrcode-LICENSE.txt",
  "index.html", "style.css", "site.js", "LICENSE", "assets/avatar.svg",
  "assets/roboto.css", "assets/roboto-LICENSE.txt",
  "assets/social-icons.js", "assets/simple-icons-LICENSE.md",
  "assets/resource-types.js", "assets/markdown.css", "assets/marked.umd.js", "assets/marked-LICENSE.md",
  "assets/math.js", "assets/katex/katex.min.js", "assets/katex/katex.min.css", "assets/katex/LICENSE.txt",
  "assets/pdf-reader.css", "assets/pdf-reader.js", "assets/pdf-search.js",
  "assets/pdfjs/pdf.min.js", "assets/pdfjs/pdf.worker.min.js", "assets/pdfjs/LICENSE.txt",
  "assets/pdfjs/cmaps.bin", "assets/pdfjs/standard_fonts.bin", "assets/pdfjs/wasm.bin"
];

function assetName(link) {
  const url = link?.trim();
  if (!url || /^https?:\/\//i.test(url) || url.startsWith("#")) return;
  let path;
  try {
    path = decodeURIComponent(url.split(/[?#]/, 1)[0]);
  } catch {
    fail(400, "missing_asset");
  }
  const parts = path.split("/").filter(part => part !== ".");
  if (parts[0] !== "assets" || parts.length < 2 ||
      parts.some(part => !part || part.startsWith(".") || /[\\:\x00-\x1f\x7f<>"|?*]|[. ]$/.test(part))) {
    fail(400, "missing_asset");
  }
  return parts.join("/");
}

function script(fields) {
  return Buffer.from(Object.entries(fields).map(([key, value]) =>
    `const ${key} = ${stringifyContent(value)};\n`).join("\n"));
}

const languages = value => value && { zh: value.zh, en: value.en };

// Keep local drafts and attachment hashes out of public files.
const commonFields = new Set(["kind", "id", "title", "description", "category", "tags", "keywords", "pinned",
  "createdAt", "updatedAt", "publishedOn", "version", "versionNote"]);
function publicResource(item) {
  const fields = item.kind === "text" ? ["text", "markdown"] : item.kind === "link" ? ["url"] : ["file", "filename", "bytes"];
  const entry = Object.fromEntries(Object.entries(item).filter(([key]) => commonFields.has(key) || fields.includes(key)));
  for (const key of ["title", "description", "text"]) if (entry[key]) entry[key] = languages(entry[key]);
  return entry;
}

export function publicFiles(data, site = "") {
  const { profile, education, experience, socialLinks } = data;
  const hidden = new Set(profile.settings?.hidden);
  const teaching = hidden.has("teaching") ? [] : data.teaching;
  const studentGroups = hidden.has("students") ? [] : data.studentGroups;
  const newsItems = hidden.has("news") ? [] : data.newsItems;
  const publications = hidden.has("research") ? [] : data.publications;
  const paperSearch = hidden.has("research") ? {} : data.paperSearch;
  const resources = hidden.has("resources") ? [] : ids.ensure(data.resources.filter(published).map(publicResource));
  const archives = new Map();
  for (const entry of resources) {
    const visible = data.publicHistory instanceof Map ? data.publicHistory.get(entry.id) : undefined;
    if (!visible?.history.length) continue;
    entry.history = visible.history.map(publicResource);
    for (const [name, read] of visible.files) archives.set(name, read);
  }
  const used = new Set(resources.map(item =>
    Object.hasOwn(data.resourceCategories, item.category) ? item.category : "other"));
  const resourceCategories = Object.fromEntries(
    Object.entries(data.resourceCategories).filter(([key]) => used.has(key))
  );
  const resourceData = { resourceCategories };
  const usedTags = new Set(resources.flatMap(item => item.tags || []));
  if (usedTags.size) {
    resourceData.resourceTags = Object.fromEntries(Object.entries(data.resourceTags)
      .filter(([id]) => usedTags.has(id)).map(([id, label]) => [id, languages(label)]));
  }
  resourceData.resources = resources;
  const files = new Map([
    [".nojekyll", Buffer.alloc(0)],
    ["content.js", script({ profile, education, experience, socialLinks, teaching, studentGroups })],
    ["content/news.js", script({ newsItems })],
    ["content/publications.js", script({ paperSearch, publications })],
    ["content/resources.js", script(resourceData)]
  ]);
  for (const name of required) files.set(name, null);
  const include = link => {
    const name = assetName(link);
    if (name) files.set(name, null);
  };
  include(profile.avatar);
  for (const paper of publications) {
    for (const key of ["url", "pdf", "arxiv", "code", "data"]) include(paper[key]);
  }
  for (const school of teaching) for (const course of school.courses) include(course.syllabus);
  for (const item of resources) include(item.file);
  for (const [name, read] of archives) files.set(name, read);
  addSharePages(files, resources.length ? readFileSync(existing("index.html"), "utf8") : "",
    resources, profile, resourceCategories, profile.settings?.siteUrl || site);
  return files;
}

// zlib.crc32 was introduced in Node 22.2. Keep 22.0 and 22.1 working as well.
function fallbackCRC(bytes, previous) {
  let value = ~previous;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  }
  return ~value >>> 0;
}
const crc32 = zlib.crc32 || fallbackCRC;

// ZIP32, stored entries, UTF-8 names. Share the common fields in local and central headers.
function header(entry, central) {
  const base = central ? 6 : 4;
  const size = central ? 46 : 30;
  const buffer = Buffer.alloc(size + entry.name.length);
  buffer.writeUInt32LE(central ? 0x02014b50 : 0x04034b50);
  if (central) {
    buffer.writeUInt16LE(20, 4);
    buffer.writeUInt32LE(entry.offset, 42);
  }
  buffer.writeUInt16LE(20, base);
  buffer.writeUInt16LE(0x0800, base + 2);
  buffer.writeUInt16LE(0x0021, base + 8); // Fixed DOS date 1980-01-01 for reproducible exports.
  buffer.writeUInt32LE(entry.crc, base + 10);
  buffer.writeUInt32LE(entry.size, base + 14);
  buffer.writeUInt32LE(entry.size, base + 18);
  buffer.writeUInt16LE(entry.name.length, base + 22);
  entry.name.copy(buffer, size);
  return buffer;
}

async function writeAt(output, data, position) {
  let written = 0;
  while (written < data.length) {
    const { bytesWritten } = await output.write(data, written, data.length - written, position + written);
    if (!bytesWritten) fail(500, "write_failed");
    written += bytesWritten;
  }
}

async function buildZip(output, files) {
  if (files.size >= 0xffff) fail(413, "too_large");
  const entries = [];
  let offset = 0;
  let directorySize = 0;
  for (const [path, contents] of files) {
    const name = Buffer.from(path);
    if (name.length > 0xffff) fail(413, "too_large");
    const entry = { name, offset, size: 0, crc: 0 };
    const start = offset + 30 + name.length;
    directorySize += 46 + name.length;
    let chunks;
    if (contents !== null) {
      chunks = [typeof contents === "function" ? await contents() : contents];
    } else {
      let file, info;
      try {
        file = existing(path);
        info = await stat(file);
      } catch {
        fail(400, "missing_asset");
      }
      if (!info.isFile()) fail(400, "missing_asset");
      if (start + info.size + directorySize + 22 >= 0xffffffff) fail(413, "too_large");
      chunks = createReadStream(file);
    }
    // Leave space for the header until we know the checksum, reading each file only once.
    for await (const bytes of chunks) {
      if (start + entry.size + bytes.length + directorySize + 22 >= 0xffffffff) fail(413, "too_large");
      await writeAt(output, bytes, start + entry.size);
      entry.crc = crc32(bytes, entry.crc);
      entry.size += bytes.length;
    }
    await writeAt(output, header(entry, false), offset);
    entries.push(entry);
    offset = start + entry.size;
  }
  let position = offset;
  for (const entry of entries) {
    const central = header(entry, true);
    await writeAt(output, central, position);
    position += central.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directorySize, 12);
  end.writeUInt32LE(offset, 16);
  await writeAt(output, end, position);
  return position + end.length;
}

// Browsers restrict fetch() between file: URLs. Keep the readable Markdown
// attachments in the ZIP's data script so double-clicking index.html works.
async function offlineNotes(files, data) {
  if (data.profile.settings?.hidden?.includes("resources")) return;
  const notes = Object.create(null);
  for (const item of data.resources) {
    if (!published(item) || !item.file || types.describe(item).type !== "markdown") continue;
    const name = assetName(item.file);
    if (!name || !files.has(name)) continue;
    try {
      const path = existing(name);
      const info = await stat(path);
      if (!info.isFile() || info.size > 256 * 1024) continue;
      const bytes = await readFile(path);
      files.set(name, bytes);
      notes[item.file] = bytes.toString("utf8");
    } catch { fail(400, "missing_asset"); }
  }
  const key = "content/resources.js";
  if (Object.keys(notes).length) files.set(key, Buffer.concat([
    files.get(key), Buffer.from("\n"), script({ offlineMarkdown: notes })
  ]));
}

export async function exportSite(res, data, site) {
  const files = publicFiles(data, site);
  await offlineNotes(files, data);
  // Finish all reads before sending status 200. Missing files yield a JSON error, not a partial ZIP.
  const path = join(tmpdir(), "homepage-" + randomUUID() + ".zip");
  const output = await open(path, "wx", 0o600);
  try {
    let length;
    try {
      length = await buildZip(output, files);
    } finally {
      await output.close();
    }
    res.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="homepage-site.zip"',
      "Content-Length": length
    });
    await pipeline(createReadStream(path), res);
  } finally {
    await unlink(path);
  }
}
