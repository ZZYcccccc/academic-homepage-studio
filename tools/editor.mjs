// Local authoring only. The published static site does not need this server.
import { createServer } from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, readFileSync, realpathSync, statSync, unlinkSync } from "node:fs";
import { extname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Script } from "node:vm";

import { exportSite } from "./export.mjs";
import { createPublisher, publishedBase } from "./publish.mjs";
import { atomicWrite, attachment, checkedExport, editorAttachment, editorResources, savedLink, exampleDraft, existing, fail, maxFile, revision,
  previewHistory, restoreVersion, saveProject, stringifyContent, versionHistory, writeAttachment } from "./store.mjs";

export const project = createHash("sha256").update(realpathSync(resolve(import.meta.dirname, ".."))).digest("hex");
const token = randomUUID();
const publish = createPublisher();
const publicFiles = new Set(["index.html", "site.js", "content.js", "style.css",
  "tools/editor.css", "tools/editor.js", "tools/admin.css", "tools/admin.js",
  "tools/writer.css", "tools/writer.js", "tools/library-tools.js", "tools/library-tools.css", "tools/resource-transfer.js"]);
const types = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf",
  ".gif": "image/gif", ".txt": "text/plain", ".md": "text/markdown", ".csv": "text/csv"
};

async function serve(req, res) {
  let name;
  try {
    name = decodeURIComponent(req.url.split("?")[0]).slice(1) || "index.html";
  } catch {
    return fail(400, "invalid_path");
  }
  if (name === "api/instance") {
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ project }));
  }
  if (name === "content/resources.js") {
    res.setHeader("Content-Type", "text/javascript; charset=utf-8");
    return res.end(req.method === "HEAD" ? undefined : editorResources());
  }
  // Serve an unmodified copy of the static site under a project subpath.
  const preview = name.startsWith("preview/");
  if (preview) {
    name = name.slice("preview/".length) || "index.html";
    if (name.startsWith("tools/")) fail(404, "not_found");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'self'");
    if (name === "content/resources.js") {
      res.setHeader("Content-Type", "text/javascript; charset=utf-8");
      return res.end(req.method === "HEAD" ? undefined : previewHistory().source);
    }
  }
  if (name.startsWith("assets/history/")) {
    const read = preview && previewHistory().downloads.get(name);
    if (!read) fail(404, "not_found");
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Disposition", "attachment");
    return res.end(req.method === "HEAD" ? undefined : read());
  }
  if (!preview && (name === "admin" || name === "admin/")) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    if (req.method === "HEAD") return res.end();
    const source = readFileSync(existing("tools/admin.html"), "utf8");
    const tags = `<meta name="share-site" content="${await publishedBase()}">
      <meta name="editor-token" content="${token}">
      <meta name="editor-project" content="${project}">
      <meta name="editor-revision" content="${revision()}">`;
    return res.end(source.replace("</head>", tags + "</head>"));
  }
  // A local preview reads the latest draft content scripts. Published pages
  // have their own HTML with crawler-visible metadata generated at export.
  if (/^r\/[^/\\\\\0]+\.html$/i.test(name)) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    if (req.method === "HEAD") return res.end();
    return res.end(readFileSync(existing("index.html"), "utf8").replace("<head>", '<head><base href="../">'));
  }
  if (name.includes("\\") || name.includes("\0") ||
      name.split("/").some(part => !part || part.startsWith(".")) ||
      !(publicFiles.has(name) || /^(assets|content)\//.test(name))) fail(404, "not_found");
  const path = preview ? existing(name) : editorAttachment(name);
  if (!statSync(path).isFile()) fail(404, "not_found");
  const download = !preview && name.startsWith("assets/resources/");
  const type = download ? null : types[extname(path).toLowerCase()];
  res.setHeader("Content-Type", type || "application/octet-stream");
  if (download) res.setHeader("Content-Disposition", "attachment");
  if (req.method === "HEAD") return res.end();
  if (!preview && name === "index.html") {
    const tags = `<meta name="editor-token" content="${token}">
      <meta name="editor-revision" content="${revision()}">
      <link rel="stylesheet" href="tools/editor.css">
      <script defer src="tools/editor.js?v=11"></script>`;
    return res.end(readFileSync(path, "utf8").replace("</head>", tags + "</head>"));
  }
  createReadStream(path).on("error", () => res.destroy()).pipe(res);
}

// Insert both declarations in one write. Anchor the matches so a pasted code
// sample in a category name or resource cannot be mistaken for a declaration.
export function prependEntry(source, name, record, categoryLabel) {
  function insert(marker, entry) {
    const match = source.match(marker);
    if (!match) fail(500, "write_failed");
    const offset = match.index + match[0].length;
    source = source.slice(0, offset) + "\n  " + entry.replaceAll("\n", "\n  ") + "," + source.slice(offset);
  }
  if (categoryLabel) {
    insert(/^const[ \t]+resourceCategories\s*=\s*\{/m, JSON.stringify(record.category) + ": " + stringifyContent(categoryLabel));
  }
  insert(name === "news" ? /^const[ \t]+newsItems\s*=\s*\[/m : /^const[ \t]+resources\s*=\s*\[/m, stringifyContent(record));
  return source;
}

// Keep read/modify/rename synchronous to serialize simultaneous saves. Preserve
// existing comments and examples, and parse the new script without running it.
function prepend(name, record, categoryLabel) {
  const path = `content/${name}.js`;
  const source = readFileSync(existing(path), "utf8");
  const next = prependEntry(source, name, record, categoryLabel);
  new Script(next, { filename: path });
  atomicWrite(path, next);
}

async function handleForm(req, kind, res) {
  if (kind === "example") return exampleDraft();
  const size = Number(req.headers["content-length"]);
  if (!Number.isSafeInteger(size) || size < 1 ||
      !req.headers["content-type"]?.startsWith("multipart/form-data;")) fail(400, "invalid_form");
  const limit = ["save", "export", "restore"].includes(kind) ? 160 * 1024 * 1024 : maxFile + 1024 * 1024;
  if (size > limit) fail(413, "too_large");
  const form = await new Response(req, { headers: { "content-type": req.headers["content-type"] } })
    .formData().catch(() => fail(400, "invalid_form"));
  if (kind === "save") return saveProject(form);
  if (kind === "history") return versionHistory(form);
  if (kind === "restore") return restoreVersion(form);
  if (kind === "check-link") {
    const url = savedLink(form);
    const { checkLink } = await import("./link-check.mjs");
    return { result: await checkLink(url) };
  }
  if (kind === "export") return exportSite(res, checkedExport(form), await publishedBase());
  if (kind === "publish") return publish(form);
  const text = key => typeof form.get(key) === "string" ? form.get(key).trim() : "";
  const pair = field => ({ zh: text(field + "Zh"), en: text(field + "En") });
  const id = randomUUID();
  const title = pair("title");
  const pinned = form.get("pinned") === "on";
  if (kind === "news") {
    const type = text("type"), date = text("date"), body = pair("body"), url = text("url");
    if (!["blog", "research"].includes(type) || !/^\d{4}-\d\d-\d\d$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date ||
        !(title.zh && body.zh || title.en && body.en)) fail(400, "invalid_news");
    if (url && (!URL.canParse(url) || !["https:", "http:"].includes(new URL(url).protocol))) {
      fail(400, "invalid_url");
    }
    prepend(kind, { id, type, date, pinned, title, body, url });
  } else {
    const categoryLabel = text("category") === "+" ? pair("category") : null;
    if (categoryLabel && !categoryLabel.zh && !categoryLabel.en) fail(400, "invalid_form");
    const category = categoryLabel ? "category-" + randomUUID() : text("category") || "other";
    if (!/^[a-z][a-z0-9_-]{0,63}$/.test(category)) fail(400, "invalid_form");
    const upload = await attachment(form.get("file"), "file");
    const { filename, bytes, path: file } = upload;
    if (!title.en && !title.zh) title.en = title.zh = filename;
    const path = writeAttachment(upload);
    try {
      const stamp = new Date().toISOString();
      prepend(kind, { id, createdAt: stamp, updatedAt: stamp, version: "v1.0",
        category, pinned, keywords: text("keywords"), title, description: pair("description"),
        file, filename, bytes: bytes.length }, categoryLabel);
    } catch (error) {
      unlinkSync(path);
      throw error;
    }
  }
  return { id };
}

export function createEditorServer() {
  const server = createServer(async (req, res) => {
    const host = "127.0.0.1:" + server.address().port;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
    try {
      if (req.headers.host !== host) fail(403, "forbidden");
      if (req.method === "GET" || req.method === "HEAD") return await serve(req, res);
      if (req.method !== "POST" || !["/api/news", "/api/resources", "/api/save", "/api/history", "/api/restore",
        "/api/example", "/api/export", "/api/publish", "/api/check-link"].includes(req.url)) fail(404, "not_found");
      if (req.headers.origin !== "http://" + host || req.headers["x-editor-token"] !== token) {
        fail(403, "forbidden");
      }
      const result = await handleForm(req, req.url.slice(5), res);
      if (req.url === "/api/export") return;
      res.writeHead(result.id ? 201 : 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, ...result }));
    } catch (error) {
      if (res.headersSent) return res.destroy();
      const missing = req.method !== "POST" && error.code === "ENOENT";
      const status = error.status || (missing ? 404 : 500);
      if (status === 500) console.error(error.message);
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: error.status ? error.message : missing ? "not_found" : "write_failed" }));
    }
  });
  return server;
}

export function listenEditor(server, port) {
  return server.listen(port, "127.0.0.1", () => {
    const base = "http://127.0.0.1:" + server.address().port;
    console.log(`主页管理  ${base}/admin/\n访客预览  ${base}/preview/\n写文章    ${base}/#news\n上传资源  ${base}/#resources\n保留这个窗口，按 Control + C 退出本机编辑模式。`);
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const server = createEditorServer();
  server.on("error", error => {
    console.error(error.code === "EADDRINUSE" ? "端口已占用，请检查编辑器是否已经启动。" : error.message);
    process.exitCode = 1;
  });
  listenEditor(server, Number(process.env.PORT || 4173));
}
