import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { publicFiles } from "../tools/export.mjs";
import { checkedExport, revision } from "../tools/store.mjs";

function sample() {
  const data = JSON.parse(readFileSync(new URL("../tools/example/data.json", import.meta.url), "utf8"));
  // Keep this order test independent of timestamps in the working site's matching example IDs.
  for (const row of data.resources) row.id = "pin-test-" + row.id;
  return data;
}

function build(data) {
  const form = new URLSearchParams({ revision: revision(), data: JSON.stringify(data) });
  return publicFiles(checkedExport(form));
}

for (const [key, page] of [["newsItems", "news"], ["resources", "resources"]]) {
  test(page + " pins survive export without changing source order or revealing hidden items", () => {
    const data = sample();
    const items = data[key];
    const ids = items.map(item => item.id);
    const exported = () => {
      const script = build(data).get("content/" + page + ".js").toString();
      return JSON.parse(script.split("const " + key + " = ")[1].trim().slice(0, -1));
    };
    delete items[0].pinned;
    items[1].pinned = items[2].pinned = true;
    assert.deepEqual(exported(), items);
    items[1].pinned = false;
    assert.deepEqual(exported(), items);
    assert.deepEqual(items.map(item => item.id), ids);
    data.profile.settings = { hidden: [page], language: "en", theme: "light" };
    assert.deepEqual(exported(), []);
  });

  test(page + " rejects non-boolean pin values", () => {
    const data = sample();
    for (const value of ["false", 1, null]) {
      data[key][0].pinned = value;
      assert.throws(() => build(data), { status: 400, message: "invalid_data" });
    }
  });
}
