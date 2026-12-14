import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

function encoder() {
  const pixels = [];
  const drawing = {
    fillRect(x, y, width, height) { pixels.push([this.fillStyle, x, y, width, height]); }
  };
  const document = {
    createElement(tag) {
      assert.equal(tag, "canvas");
      return { getContext: () => drawing, pixels };
    }
  };
  const source = readFileSync(new URL("../assets/qrcode.js", import.meta.url), "utf8");
  return runInNewContext(source + "\nresourceQR", { document });
}

test("QR codes include an opaque white quiet zone and square pixel-aligned modules", () => {
  for (const path of ["cv", "long-page-name".repeat(7)]) {
    const { width, height, pixels } = encoder().canvas("https://example.org/lab/r/" + path + ".html");
    assert.equal(width, height);
    assert.deepEqual(pixels.shift(), ["#fff", 0, 0, width, height]);
    const unit = pixels[0][3];
    assert.ok(Number.isInteger(unit) && unit > 1 && pixels.length > 200);
    for (const [color, x, y, w, h] of pixels) {
      assert.equal(color, "#000");
      assert.ok(w === unit && h === unit);
      assert.ok(Math.min(x, y, width - x - w, height - y - h) >= 4 * unit);
    }
  }
});

test("QR payloads are deterministic, distinguish destinations and reject unsupported input", () => {
  const url = "https://example.org/r/one.html";
  const code = encoder().canvas(url).pixels;
  assert.deepEqual(code, encoder().canvas(url).pixels);
  assert.notDeepEqual(code, encoder().canvas(url.replace("one", "two")).pixels);
  for (const input of ["", "unencoded 网址", "a".repeat(2400)]) assert.throws(() => encoder().canvas(input));
});
