import assert from "node:assert/strict";
import { test } from "node:test";
import zlib from "node:zlib";
import { shareImage } from "../tools/share-image.mjs";

test("share covers are self-contained 1200 × 630 PNGs without embedded user data", () => {
  const image = shareImage({ kind: "link", title: "课程笔记 🌱", summary: "Not embedded as text" });
  assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.ok(!image.includes("Not embedded as text"));
  let at = 8;
  function read(type) {
    const size = image.readUInt32BE(at);
    assert.equal(image.toString("ascii", at + 4, at + 8), type);
    const bytes = image.subarray(at + 8, at + 8 + size);
    if (zlib.crc32) {
      assert.equal(zlib.crc32(image.subarray(at + 4, at + 8 + size)), image.readUInt32BE(at + 8 + size));
    }
    at += 12 + size;
    return bytes;
  }
  const header = read("IHDR");
  assert.equal(header.readUInt32BE(0), 1200);
  assert.equal(header.readUInt32BE(4), 630);
  assert.equal(header[8], 8);
  assert.equal(header[9], 3);
  assert.equal(read("PLTE").length, 256 * 3);
  const pixels = zlib.inflateSync(read("IDAT"));
  assert.equal(pixels.length, 630 * 1201);
  assert.ok(new Set(pixels).size > 80);
  assert.equal(read("IEND").length, 0);
  assert.equal(at, image.length);
});

test("cover palettes are deterministic and icons are specific to the resource type", () => {
  const render = (kind, title = "阅读笔记") => shareImage({ kind, title });
  const bytes = render("text");
  assert.ok(bytes.equals(render("text")));
  assert.ok(!bytes.equals(render("text", "Reading notes")));
  const kinds = ["text", "markdown", "image", "link", "pdf", "code", "table",
    "audio", "video", "document", "archive", "file"];
  // Compare compressed image data independently of the colors.
  const icons = kinds.map(kind => {
    const png = render(kind);
    return png.subarray(png.indexOf("IDAT")).toString("base64");
  });
  assert.equal(new Set(icons).size, kinds.length);
  assert.ok(render("__proto__").equals(render("file")));
});
