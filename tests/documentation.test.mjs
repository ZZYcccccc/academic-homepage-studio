import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve, relative, isAbsolute } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const pairs = [
  ["README.md", "README.zh-CN.md"],
  ["docs/guide.en.md", "docs/guide.zh-CN.md"],
  ["CONTRIBUTING.md", "CONTRIBUTING.zh-CN.md"]
];
const read = name => readFileSync(resolve(root, name), "utf8");
const prose = name => read(name).replace(/^```[\s\S]*?^```[ \t]*$/gm, "");
const headings = name => [...prose(name).matchAll(/^(#+) (.+)$/gm)];
const anchor = label => label.toLowerCase().replace(/[^\p{L}\p{M}\p{N} _-]/gu, "").replaceAll(" ", "-");

test("English and Chinese documentation have matching navigation, heading levels and launch commands", () => {
  for (const [en, zh] of pairs) {
    const shape = file => headings(file).map(([, level]) => level.length);
    assert.deepEqual(shape(en), shape(zh), en);
    for (const [current, other] of [[en, zh], [zh, en]]) {
      assert.ok(read(current).includes("](" + relative(dirname(current), other).replaceAll("\\", "/") + ")"), current);
      assert.ok(read(current).includes("node tools/launch.mjs"), current);
    }
  }
});

test("local links, images, commands and heading anchors resolve in both languages", () => {
  for (const name of [...pairs.flat(), "docs/releases/v1.0.0.md"]) {
    for (const [, href] of prose(name).matchAll(/\]\(([^\s)]+)\)/g)) {
      if (/^https?:\/\//.test(href)) continue;
      const [path, hash] = href.split("#").map(decodeURIComponent);
      const target = path ? resolve(root, dirname(name), path) : resolve(root, name);
      const file = relative(root, target);
      const info = name + " → " + href;
      assert.ok(!isAbsolute(file) && !file.startsWith("..") && existsSync(target), info);
      if (hash) assert.ok(headings(file).some(([, , title]) => anchor(title) === hash), info);
    }
    for (const [, path] of read(name).matchAll(/`node (tools\/[\w-]+\.mjs)`/g)) {
      assert.ok(existsSync(resolve(root, path)), name + " → " + path);
    }
  }
});
