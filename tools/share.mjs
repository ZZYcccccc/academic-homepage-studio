// Each public resource gets an HTML entry point. Link unfurlers can read all
// metadata from the response, even when they don't run site.js.
import { shareImage } from "./share-image.mjs";
import ids from "../assets/resource-ids.js";
import types from "../assets/resource-types.js";

const escape = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const plain = value => String(value || "").replace(/\s+/gu, " ").trim();
function excerpt(value, length) {
  const chars = Array.from(plain(value));
  return chars.length > length ? chars.slice(0, length - 1).join("") + "…" : chars.join("");
}

export function publicBase(value) {
  const url = types.webURL(value);
  if (!url || url.search || url.hash) return "";
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.href;
}

export function pagesBase(repository) {
  if (!repository) return "";
  const [owner, project] = repository.split("/");
  const host = owner.toLowerCase() + ".github.io";
  return "https://" + host + "/" + (project.toLowerCase() === host ? "" : project + "/");
}

function information(item, profile, categories) {
  const locale = profile.settings?.language === "zh" ? "zh" : "en";
  const local = field => plain(field?.[locale]) || plain(field?.zh) || plain(field?.en);
  const author = local(profile.name);
  const label = local(categories[item.category] || categories.other);
  const name = item.filename || item.file?.split(/[?#]/)[0].split("/").pop();
  const domain = item.kind === "link" && types.webURL(item.url)?.hostname;
  const title = local(item.title) || name || domain || (locale === "zh" ? "未命名资源" : "Untitled resource");
  let body = local(item.text);
  if (item.markdown) {
    body = body.slice(0, 1000).replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]*>|[*_#`~]/g, "");
  }
  const fallback = [author, label, domain || name].filter(Boolean).join(" · ") || title;
  const summary = excerpt(local(item.description) || body || fallback, locale === "zh" ? 94 : 185);
  return { title, summary, author, label, locale, kind: types.describe(item).type };
}

export function addSharePages(files, html, resources, profile, categories, base) {
  // Base URLs are configured by the publisher or by the ZIP export settings.
  // Keep an unconfigured ZIP relocatable rather than embedding a localhost URL.
  base = publicBase(base);
  const absolute = path => base ? new URL(path, base).href : path;
  const address = escape(base ? base + "#resources" : "../#resources");
  files.set("404.html", Buffer.from(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>资源未找到 · Resource not found</title>
<style>:root{color-scheme:light dark}body{font:16px/1.6 system-ui;margin:0;min-height:100vh;display:grid;place-items:center}main{max-width:30rem;padding:24px}small{color:light-dark(#06c,#75bcff)}h1{font-size:1.8rem;letter-spacing:-.02em}a{display:inline-block;padding:11px 22px;border-radius:28px;background:#06c;color:white;text-decoration:none}</style>
</head><body><main class="resource-missing"><small>404</small><h1>未找到这份资源</h1>
<p>链接可能有误，或资源已停止公开。</p><p lang="en">This link may be incorrect or the resource is no longer public.</p>
<a href="${address}">返回资源列表 · All resources</a></main></body></html>`));

  for (const item of resources) {
    const info = information(item, profile, categories);
    const page = ids.path(item.id);
    const image = "assets/share/" + ids.slug(item.id) + ".png";
    const title = escape(info.title);
    const description = escape(info.summary);
    const url = escape(absolute(page));
    const cover = escape(absolute(image));
    const tags = `<base href="../">
  <link rel="canonical" href="${url}">
  <meta name="description" content="${description}">
  <meta property="og:type" content="${item.kind === "text" ? "article" : "website"}">
  <meta property="og:site_name" content="${escape(info.author)}">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${cover}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${title}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${cover}">`;
    const source = html.replace(/<meta name="description"[^>]*>/, () => tags)
      .replace(/<title>[^<]*<\/title>/, () => "<title>" + title + "</title>")
      .replace(/<noscript>.*?<\/noscript>/, () => `<noscript><h1>${title}</h1><p>${description}</p><a href="#resources">资源列表 · Resources</a></noscript>`);
    files.set(page, Buffer.from(source));
    files.set(image, shareImage(info));
  }
}
