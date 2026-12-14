// Refresh the offline math renderer from an unpacked npm katex package.
// node tools/vendor-katex.mjs /path/to/package
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const src = process.argv[2];
if (!src) throw Error("Pass the path to an unpacked katex package.");
const read = name => readFileSync(join(src, name));
const { name, version } = JSON.parse(read("package.json"));
if (name !== "katex") throw Error("Expected katex.");
const out = join(import.meta.dirname, "../assets/katex");
mkdirSync(out, { recursive: true });
copyFileSync(join(src, "dist/katex.min.js"), join(out, "katex.min.js"));

// Embedded WOFF2 works under file:// where cross-file font requests can fail.
const css = read("dist/katex.min.css").toString().replace(
  /src:url\((fonts\/KaTeX_[\w-]+\.woff2)\)[^;}]+/g, (_, file) =>
    'src:url(data:font/woff2;base64,' + read("dist/" + file).toString("base64") + ') format("woff2")');
if (!css.includes("data:font/woff2") || /url\((?!data:)/.test(css)) throw Error("Unexpected font references");
writeFileSync(join(out, "katex.min.css"), css.trim() + "\n");
writeFileSync(join(out, "LICENSE.txt"), "KaTeX " + version + " https://katex.org/\n\n" +
  read("LICENSE").toString().replace(/[ \t]+$/gm, "").trimEnd() + "\n");
