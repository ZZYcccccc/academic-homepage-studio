import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const source = name => readFileSync(new URL("../assets/" + name, import.meta.url), "utf8");
const helpers = runInNewContext(source("resource-types.js") + "\nresourceTypes", { URL });

test("resource previews follow the original filename and keep source files inert", () => {
  for (const [name, type, mime] of [
    ["notes.Md", "markdown", "text/plain"], ["run.py", "code", "text/plain"],
    ["demo.html", "code", "text/plain"], ["index.js", "code", "text/plain"],
    ["results.tsv", "table", "text/plain"], ["lecture.webm", "video", "video/webm"],
    ["session.m4a", "audio", "audio/mp4"], ["figure.jpeg", "image", "image/jpeg"],
    ["data.zip", "archive", ""], ["image.svg", "file", ""], ["no-extension", "file", ""]
  ]) {
    const actual = helpers.describe({ file: "assets/resources/stored.download", filename: name });
    assert.equal(actual.type, type, name);
    assert.equal(actual.mime, mime, name);
  }
  assert.equal(helpers.describe({ file: "assets/resources/a.pdf?v=42" }).format, "PDF");
  assert.equal(helpers.describe({ kind: "text" }).format, "TXT");
  assert.equal(helpers.describe({ kind: "text", markdown: true }).format, "MD");
  assert.equal(helpers.describe({ kind: "link", url: "https://example.org/clip.mp4" }).mime, "");
});

test("web links expose a domain only for a full web address without credentials", () => {
  assert.equal(helpers.webURL("https://Example.org:9443/p?q=@a#f").hostname, "example.org");
  assert.equal(helpers.webURL("http://localhost:8080").port, "8080");
  for (const value of ["", undefined, "javascript:void(0)", "/files", "//other.test", "https:///host",
    "https://@example.org", "https://user:pass@example.org", "ftp://example.org", "https://host/a b",
    "https://host/\\x", "https://host/\u0080", "data:text/html,test"]) {
    assert.equal(helpers.webURL(value), null);
  }
});

test("bundled Markdown lexer and renderer produce only formatted text and safe links", () => {
  // Only DOM node construction is available here. Raw HTML must stay text.
  const nodes = [];
  const element = tag => {
    const node = { tag, children: [], style: {}, append(...parts) {
      this.children.push(...parts);
      for (const part of parts) if (typeof part === "object") part.parentNode = this;
    }};
    nodes.push(node);
    return node;
  };
  const document = { createDocumentFragment: () => element("fragment"), createElement: element };
  const api = runInNewContext(source("marked.umd.js") + "\n" + source("resource-types.js") + "\nresourceTypes", { document, URL });
  api.markdown("# Heading\n\n**Text** [ok](https://example.org) [bad](javascript:foo)\n\n" +
    "<img src=a onerror=alert(1)>\n\n|X|\n|---|\n|y|\n\n~~~js\nlet x = 1;\n~~~");
  for (const tag of ["h2", "strong", "table", "td", "pre", "code"]) assert.ok(nodes.some(node => node.tag === tag));
  assert.deepEqual(nodes.filter(n => n.tag === "a").map(n => n.href), ["https://example.org/"]);
  assert.ok(!nodes.some(n => n.tag === "img" || n.tag === "script" || n.innerHTML));
  assert.ok(nodes.some(n => n.children.some(part => typeof part === "string" && part.trim() === "<img src=a onerror=alert(1)>")));
});
