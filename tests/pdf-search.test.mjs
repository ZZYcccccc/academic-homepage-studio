import assert from "node:assert/strict";
import { test } from "node:test";
import { findMatches, indexText } from "../assets/pdf-search.js";

test("PDF search maps phrases across item boundaries and line breaks to original offsets", () => {
  const page = indexText([
    { str: "A re" }, { type: "beginMarkedContent" }, { str: "source", hasEOL: true },
    { str: " " }, { str: "List of papers" }
  ]);
  assert.equal(page.text, "a resource list of papers");
  assert.deepEqual(findMatches(page, " Resource  LIST "), [[
    { item: 0, start: 2, end: 4 }, { item: 2, start: 0, end: 6 }, { item: 4, start: 0, end: 4 }
  ]]);
  assert.deepEqual(findMatches(page, "resourcelist"), []);
});

test("Chinese phrases tolerate spacing added by PDF extraction and soft line breaks", () => {
  const page = indexText([{ str: "📙科  学" }, { str: "", hasEOL: true }, { str: "研\u200b究报告" }]);
  assert.deepEqual(findMatches(page, "科学研究"), [[
    { item: 0, start: 2, end: 6 }, { item: 2, start: 0, end: 3 }
  ]]);
  assert.deepEqual(findMatches(page, "学 研"), [[
    { item: 0, start: 5, end: 6 }, { item: 2, start: 0, end: 1 }
  ]]);
});

test("full-width text, ligatures and soft hyphens preserve UTF-16 highlight ranges", () => {
  const page = indexText([{ str: "📄Ｏﬃce co\u00adpy" }]);
  assert.equal(page.text, "📄office copy");
  assert.deepEqual(findMatches(page, "ＯＦＦＩＣＥ"), [[{ item: 0, start: 2, end: 6 }]]);
  assert.deepEqual(findMatches(page, "fi"), [[{ item: 0, start: 3, end: 4 }]]);
  assert.deepEqual(findMatches(page, "copy"), [[{ item: 0, start: 7, end: 12 }]]);
});

test("PDF queries are literal, bounded and reusable on a cached page", () => {
  const page = indexText([{ str: "[.*] foo [.*] FOO Foo" }]);
  assert.deepEqual(findMatches(page, "[.*]"), [
    [{ item: 0, start: 0, end: 4 }], [{ item: 0, start: 9, end: 13 }]
  ]);
  assert.deepEqual(findMatches(page, "foo", 1), [[{ item: 0, start: 5, end: 8 }]]);
  assert.equal(findMatches(page, "FOO").length, 3);
  assert.deepEqual(findMatches(page, "  \t\n"), []);
  assert.deepEqual(findMatches(indexText([]), "scan"), []);
  assert.equal(findMatches(indexText([{ str: "x".repeat(1000) }]), "x").length, 500);
});
