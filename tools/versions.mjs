// Private snapshots live outside the directories served by the static site.
// Filenames are generated from IDs and file contents, never from version labels.
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import ids from "../assets/resource-ids.js";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const directory = id => ".homepage-history/" + digest(id);
const times = ["createdAt", "updatedAt"];
const fields = ["id", "kind", "category", "tags", "pinned", "keywords", "title", "description", "text",
  "markdown", "file", "filename", "bytes", "url", "version", "versionNote", "publishedOn"];
const stamp = value => typeof value === "string" && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;

function clean(row) {
  const result = {};
  for (const name of fields) {
    if (row[name] === undefined) continue;
    if (["title", "description", "text"].includes(name)) {
      result[name] = Object.fromEntries(["zh", "en"].filter(k => typeof row[name]?.[k] === "string")
        .map(k => [k, row[name][k]]));
    } else result[name] = row[name];
  }
  return result;
}

// Empty editor controls and key ordering have no effect on the revision.
function comparable(row) {
  const result = clean(row);
  for (const key of ["title", "description", "text"]) {
    if (!result[key]) continue;
    for (const lang of ["zh", "en"]) if (!result[key][lang]) delete result[key][lang];
    if (!Object.keys(result[key]).length) delete result[key];
  }
  for (const key of ["keywords", "pinned", "markdown", "publishedOn", "versionNote"]) {
    if (!result[key]) delete result[key];
  }
  if (!result.tags?.length) delete result.tags;
  if (result.kind === "file") delete result.kind;
  result.version ||= "v1.0";
  result.category ||= "other";
  return result;
}

export function savedResources(source) {
  const match = /^const[ \t]+resources[ \t]*=\s*(\[[\s\S]*?\]);[ \t]*(?:\/\/.*)?$/m.exec(source);
  if (!match) return [];
  try {
    const rows = JSON.parse(match[1].replace(/,\s*\]$/, "]"));
    if (rows.some(row => !row || typeof row !== "object" || Array.isArray(row))) return [];
    return ids.ensure(rows);
  } catch { return []; }
}

export function createVersions({ root, existing, folder, maxFile, fail }) {
  function validate(row) {
    const date = row.publishedOn;
    if (date !== undefined && date !== "" && (typeof date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(date)
        || date.startsWith("0000") || !Number.isFinite(Date.parse(date))
        || new Date(date).toISOString().slice(0, 10) !== date)) fail(400, "invalid_date");
    if ((row.version !== undefined && (typeof row.version !== "string" || row.version.length > 48 ||
        /[\p{Cc}\u2028\u2029]/u.test(row.version))) ||
        (row.versionNote !== undefined && (typeof row.versionNote !== "string" || row.versionNote.length > 2000)) ||
        (row.historyPublic !== undefined && typeof row.historyPublic !== "boolean")) fail(400, "invalid_version");
    if (row.version !== undefined) row.version = row.version.trim() || "v1.0";
    if (!row.publishedOn) delete row.publishedOn;
    if (!row.versionNote?.trim()) delete row.versionNote;
    delete row.history;
    delete row.historyId;
    for (const key of times) if (!stamp(row[key])) delete row[key];
  }

  function changes(source, rows, uploads, restoreId) {
    const current = new Map(savedResources(source).map(item => [item.id, item]));
    const previous = [];
    const fallback = statSync(existing("content/resources.js")).mtime.toISOString();
    const now = Date.now();
    for (const row of rows) {
      const old = current.get(row.id);
      for (const key of times) delete row[key];
      if (!old) {
        row.createdAt = row.updatedAt = new Date(now).toISOString();
        row.version ||= "v1.0";
        continue;
      }
      const changed = row.id === restoreId || uploads.some(upload => upload.owner === row) ||
        !isDeepStrictEqual(comparable(old), comparable(row));
      if (!changed) {
        for (const key of times) if (stamp(old[key])) row[key] = old[key];
        if (old.fileHash && old.file === row.file) row.fileHash = old.fileHash;
        continue;
      }
      const createdAt = stamp(old.createdAt) ? old.createdAt : fallback;
      const updatedAt = stamp(old.updatedAt) ? old.updatedAt : createdAt;
      previous.push({ ...clean(old), createdAt, updatedAt, version: old.version || "v1.0",
        ...(old.status && old.status !== "published" ? { privateSnapshot: true } : {}) });
      row.createdAt = createdAt;
      row.updatedAt = new Date(Math.max(now, Date.parse(updatedAt) + 1)).toISOString();
      row.version ||= old.version || "v1.0";
    }
    return previous;
  }

  function attachmentPath(file) {
    if (!file || /^https?:\/\//i.test(file)) return;
    let name;
    try { name = decodeURIComponent(file.split(/[?#]/, 1)[0]).replace(/^\.\//, ""); } catch { return; }
    if (!/^assets\/(?:resources|uploads)\/[^./\\\0][^/\\\0]*$/.test(name)) return;
    if (!existsSync(join(root, name))) {
      if (!name.startsWith("assets/resources/")) return;
      name = ".homepage-library/files/" + basename(name);
      if (!existsSync(join(root, name))) return;
    }
    const path = existing(name);
    const info = statSync(path);
    if (!info.isFile() || info.size > maxFile) fail(400, "invalid_file");
    return path;
  }

  // Called inside the same synchronous rollback boundary as attachment writes.
  function archive(previous, undo) {
    const write = (file, bytes) => {
      writeFileSync(file, bytes, { flag: "wx", mode: 0o600 });
      undo.push(() => unlinkSync(file));
    };
    if (previous.length) folder(".homepage-history");
    for (const item of previous) {
      const dir = folder(directory(item.id));
      const historyId = randomUUID();
      const path = attachmentPath(item.file);
      let blob;
      if (path) {
        const bytes = readFileSync(path);
        blob = digest(bytes);
        item.bytes = bytes.length;
        const output = join(dir, blob + ".bin");
        if (!existsSync(output)) write(output, bytes);
        else readBlob(item.id, blob);
      }
      write(join(dir, historyId + ".json"), JSON.stringify({ item, blob, historyId }));
    }
  }

  function readBlob(id, blob) {
    if (!/^[0-9a-f]{64}$/.test(blob)) fail(409, "history_unavailable");
    try {
      const file = existing(directory(id) + "/" + blob + ".bin");
      if (statSync(file).size > maxFile) fail(409, "history_unavailable");
      const bytes = readFileSync(file);
      if (digest(bytes) !== blob) fail(409, "history_unavailable");
      return bytes;
    } catch { fail(409, "history_unavailable"); }
  }

  function records(id) {
    if (typeof id !== "string" || !id) fail(404, "missing_history");
    const dir = directory(id);
    if (!existsSync(join(root, dir))) return [];
    try {
      return readdirSync(existing(dir)).filter(name => /^[0-9a-f-]{36}\.json$/.test(name)).map(name => {
        const entry = JSON.parse(readFileSync(existing(dir + "/" + name), "utf8"));
        if (entry.historyId + ".json" !== name || entry.item.id !== id || !stamp(entry.item.updatedAt)) {
          fail(409, "history_unavailable");
        }
        return entry;
      }).sort((a, b) => b.item.updatedAt.localeCompare(a.item.updatedAt));
    } catch { fail(409, "history_unavailable"); }
  }

  function list(id) {
    return records(id).map(({ item, historyId }) => ({ ...item, historyId }));
  }

  function restore(id, historyId) {
    const entry = records(id).find(entry => entry.historyId === historyId);
    if (!entry) fail(404, "missing_history");
    const { item, blob } = entry;
    if (item.file && !blob && !/^https?:\/\//i.test(item.file)) fail(409, "history_unavailable");
    return { item: clean(item), attachment: blob ? new File([readBlob(id, blob)],
      item.filename || basename(item.file)) : undefined };
  }

  // Only a published copy or the visitor preview receives this projection.
  // A browser cannot inject a path or create a public archive through a form.
  function visible(item) {
    const files = new Map();
    const history = records(item.id).filter(entry => !entry.item.privateSnapshot).map(({ item: old, blob }) => {
      const row = { ...clean(old), createdAt: old.createdAt, updatedAt: old.updatedAt };
      if (blob) {
        if (!/^[0-9a-f]{64}$/.test(blob)) fail(409, "history_unavailable");
        row.filename ||= basename(row.file);
        row.file = "assets/history/" + blob + ".download";
        files.set(row.file, () => readBlob(item.id, blob));
      } else if (row.file && !/^https?:\/\//i.test(row.file)) {
        row.filename ||= basename(row.file);
        delete row.file;
      }
      return row;
    });
    return { history, files };
  }
  return { validate, changes, archive, restore, list, visible };
}
