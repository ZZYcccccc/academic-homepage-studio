import assert from "node:assert/strict";
import { test } from "node:test";
import types from "../assets/resource-types.js";

const rows = [
  { name: "File 10", item: { bytes: 12, pinned: true, createdAt: "2020-01-01", updatedAt: "2021-05-10" } },
  { name: "Article", item: { kind: "text", pinned: true, createdAt: "2020-01-03" } },
  { name: "file 2", item: { bytes: 12, createdAt: "2020-01-02", updatedAt: "2021-05-11" } },
  { name: "Website", item: { kind: "link" } },
  { name: "File 1", item: { bytes: 0 } },
  { name: "Unknown", item: {} }
];

function check(order, ids) {
  const sorted = types.sortRows(rows, order, "en");
  assert.deepEqual(sorted.map(row => rows.indexOf(row)), ids);
}

test("sorting by the displayed name respects numeric suffixes, locale and the original order", () => {
  const before = structuredClone(rows);
  check("name-asc", [1, 4, 2, 0, 5, 3]);
  check("name-desc", [3, 5, 0, 2, 4, 1]);
  const notes = ["讲义10", "讲义2", "讲义1"].map(name => ({ name }));
  assert.deepEqual(types.sortRows(notes, "name-asc", "zh"), notes.slice().reverse());
  check("", [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(rows, before);
});

test("file size keeps zero-byte files sortable, ties stable and unknown sizes last in both directions", () => {
  check("size-asc", [4, 0, 2, 1, 3, 5]);
  check("size-desc", [0, 2, 4, 1, 3, 5]);
});

test("editor and library date controls agree, including rows without timestamps", () => {
  for (const suffix of ["At", ""]) {
    check("created" + suffix + "-asc", [0, 2, 1, 3, 4, 5]);
    check("created" + suffix + "-desc", [1, 2, 0, 3, 4, 5]);
    check("updated" + suffix + "-asc", [0, 2, 1, 3, 4, 5]);
    check("updated" + suffix + "-desc", [2, 0, 1, 3, 4, 5]);
  }
});

test("resource type icons use a common drawing area, with fixed markup for unknown types", () => {
  const icons = ["link", "text", "file", "markdown", "table", "video", "audio", "image", "code", "pdf", "archive"]
    .map(type => types.icon(type));
  for (const icon of icons) assert.match(icon, /^<svg viewBox="0 0 24 24" aria-hidden="true">/);
  assert.equal(new Set(icons).size, icons.length);
  assert.equal(types.icon("<untrusted>"), types.icon("file"));
});
