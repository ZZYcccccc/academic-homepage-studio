// Refresh static reader files from an unpacked pdfjs-dist package.
// node tools/vendor-pdfjs.mjs /path/to/pdfjs-dist
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const src = process.argv[2];
if (!src) throw Error("Pass the path to an unpacked pdfjs-dist package.");
const read = name => readFileSync(join(src, name));
const { name, version } = JSON.parse(read("package.json"));
if (name !== "pdfjs-dist") throw Error("Expected pdfjs-dist.");
const out = join(import.meta.dirname, "../assets/pdfjs");
mkdirSync(out, { recursive: true });
for (const file of ["pdf.min", "pdf.worker.min"]) {
  // Serve ES modules with a JavaScript MIME type on the local editor too.
  copyFileSync(join(src, "legacy/build", file + ".mjs"), join(out, file + ".js"));
}

// Keep the public export allowlist small. The reader requests each group
// only if PDF.js needs one of its character maps, fonts or image decoders.
const notices = ["Mozilla PDF.js " + version + " https://github.com/mozilla/pdf.js", read("LICENSE")];
for (const group of ["cmaps", "standard_fonts", "wasm"]) {
  const files = {};
  for (const file of readdirSync(join(src, group)).sort()) {
    const bytes = read(join(group, file));
    if (file.startsWith("LICENSE")) notices.push(group + "/" + file, bytes);
    else if (/\.(bcmap|pfb|ttf|wasm)$/.test(file)) files[file] = bytes.toString("base64");
  }
  writeFileSync(join(out, group + ".bin"), gzipSync(JSON.stringify(files), { level: 9 }));
}
writeFileSync(join(out, "LICENSE.txt"), notices.join("\n\n").replace(/[ \t]+$/gm, "").trimEnd() + "\n");
