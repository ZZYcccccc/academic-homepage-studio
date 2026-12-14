// Storage for the loopback editor. Never execute content scripts on the server.
import { createHash, randomUUID } from "node:crypto";
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync,
  statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { Script } from "node:vm";
import resourceIds from "../assets/resource-ids.js";
import { createVersions, savedResources } from "./versions.mjs";

const root = realpathSync(resolve(import.meta.dirname, ".."));
export const maxFile = 50 * 1024 * 1024;
const scripts = {
  "content.js": ["profile", "education", "experience", "socialLinks", "teaching", "studentGroups"],
  "content/publications.js": ["paperSearch", "publications"],
  "content/news.js": ["newsItems"],
  "content/resources.js": ["resourceCategories", "resourceTags", "resources"]
};
const keys = Object.values(scripts).flat();
const versions = createVersions({ root, existing, folder, maxFile, fail });

export function fail(status, code) {
  throw Object.assign(new Error(code), { status });
}

// Callers supply a validated relative path. Reject symlinks, including parent directories.
export function existing(name) {
  const path = join(root, name);
  if (realpathSync(path) !== path) fail(403, "forbidden");
  return path;
}

function folder(name) {
  // The parent of each folder is verified before adding a subdirectory.
  const path = join(existing(dirname(name)), basename(name));
  if (!existsSync(path)) mkdirSync(path, { mode: 0o700 });
  return existing(name);
}

function snapshot() {
  return Object.fromEntries(Object.keys(scripts).map(file => [file, readFileSync(existing(file), "utf8")]));
}

export function revision(files = snapshot()) {
  return createHash("sha256").update(JSON.stringify(files)).digest("hex");
}

function requireData(valid) {
  if (!valid) fail(400, "invalid_data");
}

function parse(text) {
  if (typeof text !== "string") fail(400, "invalid_form");
  try {
    return JSON.parse(text, (key, value) => {
      requireData(key !== "__proto__");
      return value;
    });
  } catch {
    fail(400, "invalid_data");
  }
}

const record = value => !!value && typeof value === "object" && !Array.isArray(value);
const string = value => typeof value === "string";
const strings = value => Array.isArray(value) && value.every(string);
const records = value => Array.isArray(value) && value.every(record);
const pair = (value, test = string) => record(value) && (test(value.zh) || test(value.en))
  && [value.zh, value.en].every(v => v === undefined || test(v));
const filledPair = value => pair(value) && Boolean(value.zh?.trim() || value.en?.trim());

function validateResourceLabels(categories, tags) {
  function clean(text, limit) {
    requireData(string(text) && text.trim().length <= limit && !/[\p{Cc}\u2028\u2029]/u.test(text));
    return text.trim();
  }
  requireData(pair(categories.other) && record(tags));
  for (const label of Object.values(categories)) {
    requireData(pair(label));
    if (label.icon !== undefined) label.icon = clean(label.icon, 24);
  }

  // Either language can identify a tag. Both names may point to the same ID.
  const seen = new Map();
  for (const [id, label] of Object.entries(tags)) {
    requireData(/^[a-z][a-z0-9_-]{0,63}$/.test(id) && id !== "constructor" && id !== "prototype" && filledPair(label));
    for (const lang of ["zh", "en"]) {
      if (label[lang] === undefined) continue;
      label[lang] = clean(label[lang], 64);
      if (!label[lang]) continue;
      const name = label[lang].normalize("NFKC").trim().toLowerCase();
      requireData(!seen.has(name) || seen.get(name) === id);
      seen.set(name, id);
    }
  }
}

function link(value, mode = "relative") {
  if (value === undefined || value === "") return;
  if (!string(value) || /[\\\x00-\x1f\x7f]/.test(value)) fail(400, "invalid_url");
  const url = value.trim();
  if (/^https?:\/\//i.test(url) && URL.canParse(url)) return;
  if (mode === "news" && /^#[a-z]+$/.test(url)) return;
  if (mode === "relative" && url && !/^(?:\/|[a-z][\w+.-]*:)/i.test(url)) {
    let path;
    try { path = decodeURIComponent(url.split(/[?#]/)[0]); } catch { fail(400, "invalid_url"); }
    if (!path.includes("\\") && !path.split("/").includes("..")) return;
  }
  fail(400, "invalid_url");
}

const fileResource = item => item.kind === undefined || item.kind === "file";

function resourceLink(value) {
  if (!string(value) || /[\\\s\p{Cc}]/u.test(value) || !/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value)
      || !URL.canParse(value)) fail(400, "invalid_url");
  const url = new URL(value);
  if (!url.hostname || url.username || url.password) fail(400, "invalid_url");
}

function validate(data) {
  const { profile, education, experience, socialLinks, teaching, studentGroups,
    publications, paperSearch, newsItems, resourceCategories, resourceTags = {}, resources } = data;
  requireData([profile, socialLinks, paperSearch, resourceCategories].every(record)
    && [education, experience, teaching, studentGroups, publications, newsItems, resources].every(records));
  requireData(pair(profile.name) && pair(profile.bio, strings));
  for (const field of ["company", "position", "office", "interests"]) {
    if (profile[field] != null) requireData(pair(profile[field]));
  }
  link(profile.avatar);
  const settings = profile.settings;
  if (settings) {
    if (settings.siteUrl !== undefined && settings.siteUrl !== "") {
      resourceLink(settings.siteUrl);
      requireData(!/[?#]/.test(settings.siteUrl));
    }
    requireData(["en", "zh"].includes(settings.language) && ["light", "dark"].includes(settings.theme)
      && strings(settings.hidden) && settings.hidden.every(name =>
        ["research", "news", "teaching", "students", "resources"].includes(name)));
  }
  for (const value of Object.values(socialLinks)) link(value, "external");
  for (const item of [...education, ...experience]) requireData(pair(item.institution) && pair(item.position || item.degree));
  for (const { location, minor } of education) {
    if (location != null) requireData(pair(location));
    if (minor != null) requireData(pair(minor));
  }
  for (const school of teaching) {
    requireData(pair(school.university) && records(school.courses));
    for (const course of school.courses) {
      requireData(pair(course.title));
      link(course.syllabus);
    }
  }
  for (const group of studentGroups) {
    requireData(pair(group.title) && records(group.students) && group.students.every(s => pair(s.name)));
  }
  for (const paper of publications) {
    requireData(pair(paper.title) && pair(paper.authors, strings) && /^\d{4}$/.test(paper.year)
      && ["published", "working"].includes(paper.status || "working"));
    for (const field of ["pdf", "url", "data", "arxiv", "code"]) link(paper[field]);
  }
  for (const { pinned } of [...newsItems, ...resources]) {
    requireData(pinned === undefined || typeof pinned === "boolean");
  }
  const ids = new Set();
  for (const article of newsItems) {
    const { date, type, id } = article;
    requireData(string(id) && id && !ids.has(id) && ["blog", "research"].includes(type)
      && /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date))
      && new Date(date).toISOString().slice(0, 10) === date && pair(article.title) && pair(article.body));
    ids.add(id);
    link(article.url, "news");
  }
  validateResourceLabels(resourceCategories, resourceTags);
  const resourcePaths = new Set();
  for (const item of resources) {
    versions.validate(item);
    requireData(item.tags === undefined || (strings(item.tags) && new Set(item.tags).size === item.tags.length
      && item.tags.every(id => Object.hasOwn(resourceTags, id))));
    requireData((item.description === undefined || pair(item.description))
      && (item.keywords === undefined || string(item.keywords))
      && (item.category === undefined || string(item.category)));
    // Old attachments can lack an ID. Every new permalink must be unambiguous.
    if (item.id !== undefined || !fileResource(item)) {
      requireData(string(item.id) && item.id.trim() && item.id.isWellFormed() && !resourcePaths.has(resourceIds.path(item.id)));
      resourcePaths.add(resourceIds.path(item.id));
    }
    if (item.kind === "text") {
      requireData(filledPair(item.title) && filledPair(item.text) && item.file === undefined && item.url === undefined
        && (item.markdown === undefined || typeof item.markdown === "boolean"));
      continue;
    }
    requireData(item.markdown === undefined && item.text === undefined);
    if (item.kind === "link") {
      requireData(filledPair(item.title) && item.file === undefined);
      resourceLink(item.url);
      continue;
    }
    requireData(fileResource(item) && pair(item.title) && string(item.file) && item.file
      && (!item.filename || string(item.filename)));
    link(item.file);
  }
}

// The example pack is separate from the working data and never served as a directory.
// Stage missing example files in the browser. Only a normal project save writes them.
function exampleFile(name) {
  if (!/^[a-z0-9-]+\.(?:csv|md|pdf)$/.test(name)) fail(400, "invalid_file");
  return readFileSync(existing("tools/example/resources/" + name));
}

export function exampleDraft() {
  try {
    const data = parse(readFileSync(existing("tools/example/data.json"), "utf8"));
    validate(data);
    const files = {};
    for (const item of data.resources) {
      if (!fileResource(item)) continue;
      const name = basename(item.file);
      const bytes = exampleFile(name);
      if (item.file !== "assets/resources/" + name || item.bytes !== bytes.length) fail(400, "invalid_file");
      if (sameFile(item.file, bytes)) continue;
      item.file = "example:" + name;
      item.filename = name;
      files[item.file] = bytes.toString("base64");
    }
    return { data, files };
  } catch {
    fail(400, "example_unavailable");
  }
}

function sameFile(file, bytes) {
  if (!existsSync(join(root, file))) return false;
  const path = existing(file);
  return statSync(path).size === bytes.length && readFileSync(path).equals(bytes);
}

export function checkedExport(form) {
  const files = snapshot();
  if (form.get("revision") !== revision(files)) fail(409, "conflict");
  const data = parse(form.get("data"));
  validate(data);
  // Sharing history requires explicit consent in the saved project, even if
  // the client submits its own history or tries to opt in at export time.
  const rows = new Map(savedResources(files["content/resources.js"]).map(row => [row.id, row]));
  data.publicHistory = new Map();
  for (const item of data.resources) {
    const saved = rows.get(item.id);
    if (saved) {
      for (const key of ["createdAt", "updatedAt", "version", "versionNote", "publishedOn"]) {
        if (saved[key]) item[key] = saved[key];
        else delete item[key];
      }
    }
    if (saved?.historyPublic === true && item.historyPublic === true && !data.profile.settings?.hidden?.includes("resources")) {
      data.publicHistory.set(item.id, versions.visible(saved));
    }
  }
  return data;
}

export function versionHistory(form) {
  const before = snapshot();
  if (form.get("revision") !== revision(before)) fail(409, "conflict");
  const id = form.get("id");
  if (!savedResources(before["content/resources.js"]).some(item => item.id === id)) fail(404, "missing_history");
  return { history: versions.list(id) };
}

export function restoreVersion(form) {
  const before = snapshot();
  if (form.get("revision") !== revision(before)) fail(409, "conflict");
  const data = parse(form.get("data"));
  validate(data);
  const id = form.get("id");
  data.resources = savedResources(before["content/resources.js"]);
  const index = data.resources.findIndex(row => row.id === id);
  if (index < 0) fail(404, "missing_history");
  const current = data.resources[index];
  const { item, attachment } = versions.restore(id, form.get("historyId"));
  if (current.historyPublic === true) item.historyPublic = true;
  if (item.category && !Object.hasOwn(data.resourceCategories, item.category)) item.category = "other";
  if (item.tags) item.tags = item.tags.filter(key => Object.hasOwn(data.resourceTags || {}, key));
  const payload = new FormData();
  if (attachment) {
    item.file = "upload:" + randomUUID();
    payload.set(item.file, attachment);
    if (current.file) payload.set("replace:" + item.file, current.file);
  }
  data.resources[index] = item;
  payload.set("data", JSON.stringify(data));
  payload.set("changed", '["resources"]');
  payload.set("revision", form.get("revision"));
  return saveProject(payload, id);
}

export function previewHistory() {
  const source = readFileSync(existing("content/resources.js"), "utf8");
  const rows = savedResources(source);
  const downloads = new Map();
  const history = [];
  for (const row of rows) {
    if (row.historyPublic !== true) continue;
    const visible = versions.visible(row);
    for (const [path, read] of visible.files) downloads.set(path, read);
    if (visible.history.length) history.push([row.id, visible.history]);
  }
  const append = history.length ? "\nfor (const [id, history] of " + stringifyContent(history) +
    ") { const item = resources.find(row => row.id === id); if (item) item.history = history; }\n" : "";
  return { source: source + append, downloads };
}

const safeExtension = /^\.(pdf|docx?|pptx?|xlsx?|odt|ods|odp|csv|tsv|txt|md|zip|gz|7z|png|jpe?g|webp|gif|avif|bmp|mp4|m4v|mov|webm|ogv|mp3|wav|ogg|oga|m4a|aac|flac|opus)$/;

// Store new binary files under generated names, never the name supplied by a client.
export async function attachment(file, field) {
  if (!(file instanceof File) || !file.name) fail(400, "missing_file");
  if (file.size > maxFile) fail(413, "too_large");
  const filename = file.name.split(/[\\/]/).pop().replace(/[\x00-\x1F\x7F]/g, "").trim();
  if (!filename || filename === "." || filename === "..") fail(400, "missing_file");
  const ext = extname(filename).toLowerCase();
  const bytes = Buffer.from(await file.arrayBuffer());
  if (field === "avatar") {
    const head = bytes.toString("hex", 0, 12);
    const image = (/^\.jpe?g$/.test(ext) && head.startsWith("ffd8ff"))
      || (ext === ".png" && head.startsWith("89504e470d0a1a0a"))
      || (ext === ".webp" && /^52494646.{8}57454250$/.test(head))
      || (ext === ".gif" && /^474946383[79]61/.test(head));
    if (!image) fail(400, "invalid_file");
  }
  if (field === "pdf" && (ext !== ".pdf" || bytes.toString("latin1", 0, 5) !== "%PDF-")) {
    fail(400, "invalid_file");
  }
  const directory = field === "file" ? "assets/resources" : "assets/uploads";
  return { filename, bytes, path: directory + "/" + randomUUID() + (safeExtension.test(ext) ? ext : ".download") };
}

async function prepareFiles(form, data, changed) {
  const uploads = new Map();
  let total = 0;
  async function replace(item, field) {
    if (field === "file" && item?.file?.startsWith("example:")) {
      delete item.fileHash;
      const key = item.file;
      const name = key.slice("example:".length);
      const bytes = exampleFile(name);
      const path = "assets/resources/" + name;
      item.bytes = bytes.length;
      // Never overwrite an unrelated file that happens to use the original name.
      if (existsSync(join(root, path)) && !sameFile(path, bytes)) {
        if (!uploads.has(key)) uploads.set(key, {
          bytes, path: "assets/resources/" + randomUUID() + extname(name)
        });
        item.file = uploads.get(key).path;
        item.filename = name;
      } else {
        item.file = path;
        delete item.filename;
        if (!existsSync(join(root, path))) uploads.set(key, { bytes, path });
      }
      return;
    }
    if (!string(item?.[field]) || !item[field].startsWith("upload:")) return;
    const key = item[field];
    if (uploads.has(key) && uploads.get(key).field !== field) fail(400, "invalid_file");
    if (!uploads.has(key)) {
      const input = form.get(key);
      if (input instanceof File) total += input.size;
      if (total > 160 * 1024 * 1024) fail(413, "too_large");
      uploads.set(key, { field, ...await attachment(input, field) });
    }
    const file = uploads.get(key);
    item[field] = file.path;
    if (field === "file") {
      // One upload used by several entries is always stored under a fresh URL.
      file.previous = file.owner ? null : form.get("replace:" + key);
      file.owner = item;
      delete item.fileHash;
      item.filename = file.filename;
      item.bytes = file.bytes.length;
    }
  }
  if (changed.has("profile")) await replace(data.profile, "avatar");
  if (changed.has("resources")) {
    for (const item of data.resources) if (fileResource(item)) await replace(item, "file");
  }
  if (changed.has("publications")) for (const paper of data.publications) await replace(paper, "pdf");
  if (changed.has("teaching")) {
    for (const school of data.teaching) for (const course of school.courses) await replace(course, "syllabus");
  }
  return [...uploads.values()];
}

// JSON leaves these two line separators unescaped. Pasted code after one must
// never look like a new top-level declaration to the next save.
export function stringifyContent(value) {
  return JSON.stringify(value, null, 2).replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
}

// Only replace selected declarations. Keep unrelated content and explanatory comments unchanged.
function render(file, source, data, changed) {
  const names = scripts[file];
  const declarations = [...source.matchAll(new RegExp("^const[ \\t]+(" + names.join("|") + ")[ \\t]*=", "gm"))];
  const declared = new Set(declarations.map(match => match[1]));
  if (declared.size !== declarations.length || names.some(name => name !== "resourceTags" && !declared.has(name))) {
    fail(500, "write_failed");
  }
  let next = source;
  for (let i = declarations.length - 1; i >= 0; i--) {
    const { index, 1: key } = declarations[i];
    if (!changed.has(key)) continue;
    const segment = source.slice(index, declarations[i + 1]?.index);
    const end = segment.search(/;(?=\s*(?:\/\/[^\n]*\s*)*$)/);
    if (end < 0) fail(500, "write_failed");
    next = next.slice(0, index) + "const " + key + " = " + stringifyContent(data[key])
      + next.slice(index + end);
  }
  // Older resource files have no tag registry. Append it after the existing
  // comments and declarations only when the editor first saves tags.
  if (names.includes("resourceTags") && !declared.has("resourceTags")) {
    if (changed.has("resourceTags")) {
      next += (next.endsWith("\n") ? "\n" : "\n\n") + "const resourceTags = " + stringifyContent(data.resourceTags) + ";\n";
    } else if (changed.has("resources")) {
      requireData(!data.resources.some(item => item.tags?.length));
    }
  }
  new Script(next, { filename: file }); // Compile only, without executing the script.
  return next;
}

// Be conservative about alternate spellings of the same asset. A reference
// anywhere in a script (including another section) prevents exclusive use.
function referenceText(source) {
  return source.replace(/\\u([0-9a-f]{4})/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/\\\//g, "/").replace(/(?:%[0-9a-f]{2})+/gi, encoded => {
      try { return decodeURIComponent(encoded); } catch { return encoded; }
    }).replace(/\/(?:\.?\/)+/g, "/").normalize("NFC").toLowerCase();
}

// A form can request replacement, but only the saved resource declaration can
// establish ownership. Quick uploads may leave a trailing comma in the array.
// Hand-written JS that isn't JSON gets a fresh URL without evaluating it.
function retainResourceURLs(before, data, uploads) {
  const candidates = uploads.filter(file => string(file.previous)
    && /^assets\/resources\/[^./][^/]*$/.test(file.previous) && !/[\\%?#:*"<>|\p{Cc}]/u.test(file.previous));
  if (!candidates.length) return;
  const rows = savedResources(before["content/resources.js"]);
  const old = referenceText(Object.values(before).join("\n"));
  const remaining = referenceText(JSON.stringify(data));
  for (const upload of candidates) {
    const path = upload.previous;
    const row = rows.find(item => item.file === path && fileResource(item));
    if (!row || row.id !== upload.owner.id || candidates.some(other => other !== upload && other.previous === path)) continue;
    const ref = referenceText(path);
    if (!old.includes(ref) || old.indexOf(ref) !== old.lastIndexOf(ref) || remaining.includes(ref)) continue;
    const ext = extname(upload.filename).toLowerCase();
    const stored = extname(path).toLowerCase();
    if (stored !== ".download" && !safeExtension.test(stored)) continue;
    if (!existsSync(join(root, path))) continue;
    const stat = statSync(existing(path));
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > maxFile) continue;
    const original = string(row.filename) && row.filename ? row.filename : path;
    if ((stored !== ".download" && stored !== ext) || extname(original).toLowerCase() !== ext) {
      upload.retire = true;
      continue;
    }
    upload.path = upload.owner.file = path;
    upload.replace = true;
    // Equal-length edits must still invalidate a second editor's revision.
    upload.owner.fileHash = createHash("sha256").update(upload.bytes).digest("hex");
  }
}

// Retire only project-managed attachments referenced in the previous content.
// Other assets, manually configured paths and shared files are left alone.
function retired(before, after) {
  const paths = new Set();
  const remaining = referenceText(Object.values(after).join("\n"));
  const reference = /^\s*["']?(?:file|avatar|pdf|syllabus)["']?\s*:\s*["'](assets\/(?:resources|uploads)\/[^./\\'"\x00-\x1f][^/\\'"\x00-\x1f]*)["']/gm;
  for (const file of ["content.js", "content/publications.js", "content/resources.js"]) {
    if (before[file] === after[file]) continue;
    for (const [, path] of before[file].matchAll(reference)) {
      if (!remaining.includes(referenceText(path)) && existsSync(join(root, path))) paths.add(path);
    }
  }
  return paths;
}

function writeNew(path, contents) {
  try {
    writeFileSync(path, contents, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST" && existsSync(path)) unlinkSync(path);
    throw error;
  }
}

export function writeAttachment({path, bytes}) {
  const output = join(folder(dirname(path)), basename(path));
  writeNew(output, bytes);
  return output;
}

export function atomicWrite(file, contents) {
  const output = existing(file);
  const temp = join(dirname(output), "." + randomUUID() + ".tmp");
  writeNew(temp, contents);
  try { renameSync(temp, output); } catch (error) {
    unlinkSync(temp);
    throw error;
  }
}

// No await between version check and commit. A second tab or quick save cannot interleave.
function commit(before, after, uploads, previous) {
  const changedFiles = Object.keys(scripts).filter(file => before[file] !== after[file]);
  if (!changedFiles.length && !uploads.length) return;
  const destination = join(folder(".homepage-backups"), new Date().toISOString().replaceAll(":", "-")
    + "-" + randomUUID().slice(0, 8));
  mkdirSync(destination, { mode: 0o700 });
  const undo = [];
  try {
    versions.archive(previous, undo);
    for (const file of changedFiles) {
      const path = join(destination, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, before[file], { flag: "wx" });
    }
    for (const file of uploads) {
      if (file.replace) {
        const output = existing(file.path);
        const backup = join(destination, file.path);
        mkdirSync(dirname(backup), { recursive: true });
        copyFileSync(output, backup, constants.COPYFILE_EXCL);
        atomicWrite(file.path, file.bytes);
        undo.push(() => renameSync(backup, output));
        continue;
      }
      const output = writeAttachment(file);
      undo.push(() => unlinkSync(output));
    }
    for (const file of changedFiles) {
      atomicWrite(file, after[file]);
      undo.push(() => atomicWrite(file, before[file]));
    }
    for (const file of retired(before, after)) {
      // Keep uncertain replacement targets untouched. Only an exclusively
      // owned attachment with a format change should move out of the site.
      if (uploads.some(upload => upload.previous === file && !upload.retire)) continue;
      const path = existing(file);
      if (!statSync(path).isFile()) fail(400, "invalid_file");
      const backup = join(destination, file);
      mkdirSync(dirname(backup), { recursive: true });
      renameSync(path, backup);
      undo.push(() => renameSync(backup, path));
    }
  } catch (error) {
    for (const restore of undo.reverse()) {
      try { restore(); } catch (failure) { console.error("Restore failed:", failure.message); }
    }
    throw error;
  }
}

export async function saveProject(form, restoreId) {
  const data = parse(form.get("data"));
  const requested = parse(form.get("changed"));
  requireData(record(data) && strings(requested) && requested.every(key => keys.includes(key)));
  const changed = new Set(requested);
  if (changed.has("resourceTags")) requireData(record(data.resourceTags));
  if (changed.has("resources") && records(data.resources)) {
    resourceIds.ensure(data.resources, item => string(item.file) && item.file.startsWith("upload:")
      ? form.get("replace:" + item.file) || randomUUID() : item.file);
  }
  const uploads = await prepareFiles(form, data, changed).catch(error => {
    if (error instanceof TypeError) fail(400, "invalid_data");
    throw error;
  });
  validate(data);
  const before = snapshot();
  if (form.get("revision") !== revision(before)) fail(409, "conflict");
  retainResourceURLs(before, data, uploads);
  const previous = changed.has("resources")
    ? versions.changes(before["content/resources.js"], data.resources, uploads, restoreId) : [];
  const after = { ...before };
  for (const [file, names] of Object.entries(scripts)) {
    if (names.some(key => changed.has(key))) after[file] = render(file, before[file], data, changed);
  }
  commit(before, after, uploads, previous);
  return { revision: revision(after), data };
}
