// An editor-only exchange format. It never reads a path or follows a URL from
// an imported file. Only the enclosing editor can stage the returned File objects.
const resourceTransfer = (() => {
  "use strict";
  const format = "academic-homepage-resources";
  const MiB = 1024 * 1024, maxBytes = 128 * MiB, maxFile = 50 * MiB;
  const types = typeof module === "undefined" ? resourceTypes : require("../assets/resource-types.js");
  const common = ["kind", "status", "category", "tags", "title", "description", "keywords",
    "pinned", "publishedOn", "version", "versionNote"];
  const fields = { text: ["text", "markdown"], link: ["url"], file: ["filename", "attachment"] };
  const pick = (source, names) => Object.fromEntries(names.filter(name => source[name] !== undefined)
    .map(name => [name, source[name]]));
  const string = value => typeof value === "string";
  const record = value => value && typeof value === "object" && !Array.isArray(value);
  const filled = pair => pair.zh?.trim() || pair.en?.trim();
  const normalized = name => (name || "").normalize("NFKC").trim().toLowerCase();
  const line = (value, limit) => string(value) && value.length <= limit && !/[\p{Cc}\u2028\u2029]/u.test(value);

  function check(condition, message = "资源数据格式有误，请选择从资源工具导出的 JSON 文件。") {
    if (!condition) throw new Error(message);
  }

  function keys(value, allowed) {
    check(record(value) && Object.keys(value).every(key => allowed.includes(key)));
  }

  function pair(value, icon = false) {
    keys(value, icon ? ["zh", "en", "icon"] : ["zh", "en"]);
    check([value.zh, value.en].some(string) &&
      [value.zh, value.en].every(v => v === undefined || string(v)));
  }

  function catalog(labels, tags, exporting) {
    check(record(labels) && Object.keys(labels).length <= 2000);
    const clean = {};
    for (const [key, original] of Object.entries(labels)) {
      check(/^[a-z][a-z0-9_-]{0,63}$/.test(key) && key !== "constructor" && key !== "prototype",
        "分类或标签标识无效。");
      const label = exporting ? pick(original, tags ? ["zh", "en"] : ["zh", "en", "icon"]) : original;
      pair(label, !tags);
      check(filled(label) && [label.zh, label.en].every(name => name === undefined || line(name, tags ? 64 : 512))
        && (label.icon === undefined || line(label.icon, 24)), "请检查分类和标签的名称或图标。");
      clean[key] = label;
    }
    return clean;
  }

  // Tags are unique across both languages. Categories may intentionally share
  // one translation, so only match them by the complete bilingual name.
  function mergeCatalog(local, incoming, tags) {
    const merged = structuredClone(local || {});
    const remap = new Map(), byName = new Map();
    const names = label => tags ? [normalized(label.zh), normalized(label.en)].filter(Boolean)
      : [JSON.stringify([normalized(label.zh), normalized(label.en)])];
    for (const [id, label] of Object.entries(merged)) {
      for (const name of names(label)) byName.set(name, id);
    }
    for (const [id, label] of Object.entries(incoming)) {
      const aliases = names(label);
      const matches = new Set(aliases.map(name => byName.get(name)).filter(Boolean));
      check(matches.size <= 1, "导入标签的中英文名称分别对应两个已有标签，请先统一名称。");
      let target = !tags && id === "other" && merged.other ? "other" : [...matches][0];
      if (!target) {
        target = Object.hasOwn(merged, id) ? (tags ? "tag-" : "category-") + crypto.randomUUID() : id;
        merged[target] = label;
        for (const name of aliases) byName.set(name, target);
      }
      remap.set(id, target);
    }
    return { merged, remap };
  }

  function validate(row, categories, tags) {
    check(record(row) && string(row.kind) && Object.hasOwn(fields, row.kind));
    keys(row, [...common, ...fields[row.kind]]);
    check(["published", "draft", "archived"].includes(row.status));
    check(string(row.category) && Object.hasOwn(categories, row.category), "有资源引用了不存在的分类。");
    if (row.tags !== undefined) {
      check(Array.isArray(row.tags) && row.tags.length <= Object.keys(tags).length &&
        new Set(row.tags).size === row.tags.length && row.tags.every(key => string(key) && Object.hasOwn(tags, key)),
        "请检查资源引用的标签。");
    }
    pair(row.title);
    if (row.description !== undefined) pair(row.description);
    check(row.keywords === undefined || string(row.keywords));
    check(row.pinned === undefined || typeof row.pinned === "boolean");
    check((row.version === undefined || line(row.version, 48)) &&
      (row.versionNote === undefined || (string(row.versionNote) && row.versionNote.length <= 2000)),
      "请检查版本号或更新说明。");
    const day = row.publishedOn;
    if (day !== undefined && day !== "") check(string(day) && /^\d{4}-\d\d-\d\d$/.test(day)
      && !day.startsWith("0000") && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day,
      "请检查资源发布日期。");
    if (row.kind === "text") {
      pair(row.text);
      check(filled(row.title) || filled(row.text), "文字资料缺少标题和正文。");
      check(row.markdown === undefined || typeof row.markdown === "boolean");
    } else if (row.kind === "link") {
      check(string(row.url) && (row.url ? types.webURL(row.url) : filled(row.title)), "请检查外部链接的网址或标题。");
    } else {
      const name = row.filename;
      check(line(name, 1024) && name.trim() && !/[\\/:]/.test(name) && !/^\.{1,2}$/.test(name.trim()),
        "附件名称不能含有路径。");
      check(Number.isInteger(row.attachment) && row.attachment >= 0, "找不到资源的附件。");
    }
  }

  // Keep conversions bounded even on browsers without Uint8Array.toBase64.
  function encode(bytes) {
    if (bytes.toBase64) return bytes.toBase64();
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 24576) {
      chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
    }
    return chunks.join("");
  }

  function decode(encoded) {
    check(string(encoded) && encoded.length % 4 === 0 && encoded.length <= Math.ceil(maxFile / 3) * 4 &&
      !/[^A-Za-z0-9+/=]/.test(encoded), "附件格式或大小有误。");
    const end = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
    const length = encoded.length / 4 * 3 - end;
    check(length <= maxFile && encoded.indexOf("=") === (end ? encoded.length - end : -1), "附件格式或大小有误。");
    const bytes = new Uint8Array(length);
    for (let i = 0; i < encoded.length; i += 32768) {
      const chunk = atob(encoded.slice(i, i + 32768));
      for (let j = 0; j < chunk.length; j++) bytes[i * 3 / 4 + j] = chunk.charCodeAt(j);
    }
    return bytes;
  }

  function checkSize(total) {
    check(total <= 90 * MiB, "资源包中的附件合计不能超过 90 MB。");
  }

  function checkJSON(text) {
    check(string(text) && text.length <= maxBytes && new Blob([text]).size <= maxBytes,
      "资源数据 JSON 不能超过 128 MB。");
  }

  async function pack(data, readFile) {
    const resourceCategories = catalog(data.resourceCategories, false, true);
    const resourceTags = catalog(data.resourceTags || {}, true, true);
    const resources = [], attachments = [], paths = new Map(), contents = new Map();
    const names = new Set();
    let total = 0;
    for (const item of data.resources) {
      if (item.status === "trashed") continue;
      check(resources.length < 5000, "一次最多交换 5000 份资源。");
      const row = pick(item, common);
      row.status ??= "published";
      row.kind ??= "file";
      row.title = pick(item.title || { zh: "" }, ["zh", "en"]);
      if (item.description) row.description = pick(item.description, ["zh", "en"]);
      if (!Object.hasOwn(resourceCategories, row.category)) row.category = "other";
      if (row.kind === "text") {
        row.text = pick(item.text || { zh: "" }, ["zh", "en"]);
        if (item.markdown !== undefined) row.markdown = item.markdown;
      } else if (row.kind === "link" || types.webURL(item.file)) {
        row.kind = "link";
        row.url = item.url ?? item.file ?? "";
      } else {
        const path = item.file;
        check(string(path) && /^(?:assets\/(?:resources|uploads)\/|upload:|example:)[^./\\%?#][^/\\%?#]*$/.test(path),
          "缺少本机附件或路径无效，请重新选择文件。");
        row.filename = item.filename || path.split("/").pop();
        if (!paths.has(path)) {
          let bytes;
          try { bytes = await readFile(item); } catch { throw new Error("无法读取附件，请确认文件仍在本机。"); }
          check(bytes instanceof Uint8Array, "无法读取附件，请确认文件仍在本机。");
          check(bytes.length <= maxFile, "单个附件不能超过 50 MB。");
          const encoded = encode(bytes);
          if (!contents.has(encoded)) contents.set(encoded, attachments.push(encoded) - 1);
          paths.set(path, contents.get(encoded));
        }
        row.attachment = paths.get(path);
        const key = row.attachment + ":" + row.filename;
        if (!names.has(key)) {
          names.add(key);
          const encoded = attachments[row.attachment];
          total += encoded.length / 4 * 3 - (encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0);
          checkSize(total);
        }
      }
      validate(row, resourceCategories, resourceTags);
      resources.push(row);
    }
    const text = JSON.stringify({ format, version: 1, resourceCategories, resourceTags, resources, attachments });
    checkJSON(text);
    return text;
  }

  function unpack(text, data) {
    checkJSON(text);
    let source;
    try { source = JSON.parse(text); } catch { throw new Error("无法解析 JSON，请确认资源数据文件完整。"); }
    keys(source, ["format", "version", "resources", "attachments", "resourceCategories", "resourceTags"]);
    check(source.format === format && source.version === 1 && Array.isArray(source.resources)
      && source.resources.length <= 5000 && Array.isArray(source.attachments)
      && source.attachments.length <= source.resources.length);
    const categories = catalog(source.resourceCategories, false, false);
    const tags = catalog(source.resourceTags, true, false);
    const categoryMap = mergeCatalog(data.resourceCategories, categories, false);
    const tagMap = mergeCatalog(data.resourceTags, tags, true);
    const files = new Map(), decoded = new Map(), names = new Map();
    let total = 0;
    for (const row of source.resources) {
      validate(row, categories, tags);
      row.category = categoryMap.remap.get(row.category);
      if (row.tags) row.tags = [...new Set(row.tags.map(key => tagMap.remap.get(key)))];
      row.status = "draft";
      row.id = crypto.randomUUID();
      if (row.kind !== "file") continue;
      const index = row.attachment;
      check(index < source.attachments.length, "资源包缺少附件。");
      if (!decoded.has(index)) decoded.set(index, decode(source.attachments[index]));
      const bytes = decoded.get(index);
      const name = index + ":" + row.filename;
      if (!names.has(name)) {
        total += bytes.length;
        checkSize(total);
        const key = "import:" + files.size;
        files.set(key, new File([bytes], row.filename, { type: "application/octet-stream" }));
        names.set(name, key);
      }
      row.file = names.get(name);
      row.bytes = bytes.length;
      delete row.attachment;
      delete row.kind;
    }
    check(decoded.size === source.attachments.length, "资源包包含未引用的附件。");
    return { resources: source.resources, resourceCategories: categoryMap.merged, resourceTags: tagMap.merged, files };
  }

  return { pack, unpack, maxBytes };
})();
if (typeof module !== "undefined") module.exports = resourceTransfer;
