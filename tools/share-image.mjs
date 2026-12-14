// Small, self-contained Open Graph covers. The title and description stay in
// the page metadata, where clients can render any script with their own fonts.
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";

const width = 1200, height = 630;
const white = 255;

// Rounded strokes in an icon-sized coordinate space, centred on the cover.
function arc(cx, cy, radius, angle) {
  return Array.from({ length: 25 }, (_, i) => {
    const a = angle + Math.PI * i / 24;
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
  }).flat();
}
const document = [-8, -10, 2, -10, 8, -4, 8, 10, -8, 10, -8, -10];
const chain = [1, 6, ...arc(-4.5, 4.5, 5, Math.PI / 4), -6, -1];
const icons = {
  text: [[-10, -8, 10, -8], [-10, -2.5, 10, -2.5], [-10, 3, 10, 3], [-10, 8.5, 3, 8.5]],
  markdown: [[-11, 7, -11, -7, -5, 1, 1, -7, 1, 7], [9, -7, 9, 7], [5, 3, 9, 7, 13, 3]],
  link: [[-4, 4, 4, -4], chain, chain.map(x => -x)],
  pdf: [[-12, 6, -12, -6, ...arc(-9, -2.5, 3.5, -Math.PI / 2), -12, 1],
    [-2, 6, -2, -6, ...arc(-1.5, 0, 6, -Math.PI / 2), -2, 6],
    [8, 6, 8, -6, 13, -6], [8, 0, 12, 0]],
  code: [[-6, -6, -12, 0, -6, 6], [3, -10, -3, 10], [6, -6, 12, 0, 6, 6]],
  image: [[-10, -9, 10, -9, 10, 9, -10, 9, -10, -9], [-10, 5, -3, -2, 2, 3, 5, 0, 10, 5], [5, -5, 5, -5]],
  table: [[-10, -9, 10, -9, 10, 9, -10, 9, -10, -9], [-10, -3, 10, -3], [-10, 3, 10, 3], [-3, -9, -3, 9]],
  archive: [[-11, -9, 11, -9, 11, -4, -11, -4, -11, -9], [-9, -4, -9, 9, 9, 9, 9, -4], [-3, 1, 3, 1]],
  video: [[-7, -10, 10, 0, -7, 10, -7, -10]],
  audio: [4, 7, 11, 6, 9, 5, 3].map((h, i) => [3 * i - 9, -h, 3 * i - 9, h]),
  document: [document, [2, -10, 2, -4, 8, -4], [-4, 1, 4, 1], [-4, 5, 2, 5]],
  file: [document, [2, -10, 2, -4, 8, -4]]
};
const colors = {
  text: [18, 102, 234], markdown: [198, 99, 17], pdf: [227, 46, 67],
  link: [79, 68, 222], image: [133, 65, 199], audio: [218, 44, 115],
  code: [0, 143, 131], table: [13, 144, 84], video: [53, 79, 198],
  archive: [196, 99, 35], file: [32, 104, 202], document: [26, 92, 208]
};

// Each type has a reusable indexed PNG raster. Only the 768-byte palette
// varies between resources, so exporting large collections stays cheap.
function palette(kind, identity) {
  const seed = createHash("sha256").update(identity).digest();
  const bytes = Buffer.alloc(256 * 3);
  for (let c = 0; c < 3; c++) {
    const mid = Math.max(0, Math.min(255, colors[kind][c] + (seed[c] - 128) / 5));
    const dark = mid * 0.62 + [5, 7, 24][c];
    const light = mid * 0.78 + [15, 62, 68][c];
    for (let i = 0; i < 256; i++) {
      const value = i < 80 ? dark + (mid - dark) * i / 80
        : i < 155 ? mid + (light - mid) * (i - 80) / 75
        : light + (255 - light) * (i - 155) / 100;
      bytes[3 * i + c] = Math.min(255, Math.round(value));
    }
  }
  return bytes;
}

const stride = width + 1; // each scanline starts with PNG filter 0
function layers() {
  const pixels = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width, v = y / height;
      const wave = v + 0.46 * u - 0.21 * Math.sin(u * 5.2);
      const lift = Math.min(1, Math.max(0, (wave - 0.5) * 5));
      pixels[y * stride + x + 1] = Math.round(249 - 38 * v + 13 * lift - 16 * u);
    }
  }
  function card(cx, cy, angle, front) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    for (let y = 0; y < height; y++) {
      for (let x = cx - 290; x < cx + 290; x++) {
        const u = (x - cx) * cos + (y - cy) * sin;
        const v = (y - cy) * cos - (x - cx) * sin;
        const dx = Math.abs(u) - 100, dy = Math.abs(v) - 100;
        const d = dx < 0 || dy < 0 ? Math.max(dx, dy) - 74 : Math.sqrt(dx * dx + dy * dy) - 74;
        const i = y * stride + x + 1;
        if (d >= 66) continue;
        if (d > 0) {
          const shade = 1 - d / 66;
          pixels[i] -= Math.round((18 + 0.055 * v) * shade * shade);
        }
        if (d < 1) {
          const tint = front ? 89 - v * 0.25 - u * 0.09 : 252 - (v + 174) * 0.07;
          const rim = Math.min(1, Math.max(0, d + 3)) * (front ? 0.36 : 1);
          const alpha = Math.min(1, 1 - d);
          pixels[i] = Math.round(pixels[i] * (1 - alpha) + (tint + (white - tint) * rim) * alpha);
        }
      }
    }
  }
  card(490, 306, -0.26, false);
  card(710, 306, 0.26, false);
  card(600, 325, 0, true);
  return pixels;
}

function stroke(pixels, path) {
  for (let i = 2; i < path.length; i += 2) {
    const x1 = 600 + 9 * path[i - 2], y1 = 325 + 9 * path[i - 1];
    const x2 = 600 + 9 * path[i], y2 = 325 + 9 * path[i + 1];
    const dx = x2 - x1, dy = y2 - y1;
    const length2 = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y1, y2)) - 10; y <= Math.max(y1, y2) + 10; y++) {
      for (let x = Math.floor(Math.min(x1, x2)) - 10; x <= Math.max(x1, x2) + 10; x++) {
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / length2));
        const d = Math.sqrt((x - x1 - dx * t) ** 2 + (y - y1 - dy * t) ** 2);
        const p = y * stride + x + 1;
        pixels[p] += Math.round((white - pixels[p]) * Math.min(1, Math.max(0, 9.5 - d)));
      }
    }
  }
}

function chunk(type, data) {
  const result = Buffer.alloc(12 + data.length);
  result.writeUInt32BE(data.length);
  result.write(type, 4, "ascii");
  data.copy(result, 8);
  let crc = -1;
  for (let i = 4; i < result.length - 4; i++) {
    crc ^= result[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  result.writeUInt32BE(~crc >>> 0, result.length - 4);
  return result;
}

const header = Buffer.alloc(13);
header.writeUInt32BE(width);
header.writeUInt32BE(height, 4);
header[8] = 8;
header[9] = 3;
const signature = Buffer.from("89504e470d0a1a0a", "hex");
const raster = new Map();
let background;

export function shareImage({ title, summary, kind, label, author, locale }) {
  const type = typeof kind === "string" && Object.hasOwn(icons, kind) ? kind : "file";
  if (!raster.has(type)) {
    const pixels = Buffer.from(background ??= layers());
    for (const path of icons[type]) stroke(pixels, path);
    raster.set(type, chunk("IDAT", deflateSync(pixels)));
  }
  const identity = JSON.stringify([title, summary, label, author, locale]);
  return Buffer.concat([signature, chunk("IHDR", header), chunk("PLTE", palette(type, identity)),
    raster.get(type), chunk("IEND", Buffer.alloc(0))]);
}
