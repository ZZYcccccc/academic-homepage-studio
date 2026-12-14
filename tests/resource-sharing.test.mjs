import assert from "node:assert/strict";
import { test } from "node:test";
import ids from "../assets/resource-ids.js";
import { publicFiles } from "../tools/export.mjs";
import { pagesBase } from "../tools/share.mjs";

const file = { id: "data-set", category: "methods", title: { en: "Field data" }, file: "assets/resources/data.csv" };
const article = {
  id: "field-notes", kind: "text", category: "methods", markdown: true,
  title: { en: "Notes", zh: "调查笔记" },
  text: { en: "## Week one\n\nRead **both** [reports](https://example.org).", zh: "# 第一周\n\n阅读**两份**报告。" }
};
const link = {
  id: "course", kind: "link", title: { en: "Course", zh: "课程" },
  description: { en: "Lecture notes", zh: "课程讲义" }, url: "https://example.org/course"
};

function project(resources, settings = {}) {
  return {
    profile: { name: { en: "Chen", zh: "小陈" }, settings },
    socialLinks: {}, education: [], experience: [], studentGroups: [], teaching: [],
    publications: [], paperSearch: {}, newsItems: [],
    resourceCategories: { methods: { en: "Methods", zh: "研究方法" }, other: { en: "Other", zh: "其他" } },
    resources
  };
}

function published(files) {
  return JSON.parse(files.get("content/resources.js").toString().match(/^const resources = (\[[\s\S]*?\]);$/m)[1]);
}

// Read the raw response, as a share crawler without JavaScript would.
function tags(files, id) {
  const html = files.get(ids.path(id)).toString();
  const head = html.slice(0, html.indexOf("</head>"));
  return Object.fromEntries([...head.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)]
    .map(([, name, value]) => [name, value]));
}

test("resource IDs and addresses survive reordering, edits, category changes and file replacement", () => {
  const site = "https://example.org/people/chen/";
  const first = publicFiles(project([file, article, link]), site);
  const changed = { ...file, category: "other", title: { en: "Handout" }, file: "assets/resources/new.pdf" };
  const later = publicFiles(project([{ ...link, url: "https://example.org/new" }, changed,
    { ...article, title: { en: "Diary" }, text: { en: "Updated" } }]), site);
  assert.deepEqual(published(later).map(item => item.id), [link.id, file.id, article.id]);
  for (const { id } of [file, article, link]) {
    const url = site + "r/" + id + ".html";
    assert.equal(tags(first, id)["og:url"], url);
    assert.equal(tags(later, id)["og:url"], url);
    assert.ok(later.get(ids.path(id)).toString().includes('<link rel="canonical" href="' + url + '">'));
  }
  assert.equal(tags(later, file.id)["og:title"], "Handout");
  assert.equal(tags(later, article.id)["og:description"], "Updated");
  assert.ok(later.has(changed.file) && !later.has(file.file));
});

test("legacy file IDs are reproducible before saving and retained once assigned, including shared files", () => {
  const old = { file: "assets/resources/early.txt", title: { en: "Early notes" } };
  const first = publicFiles(project([old]));
  const [migrated] = published(first);
  assert.ok(migrated.id && first.has(ids.path(migrated.id)));
  assert.equal(old.id, undefined, "export must not mutate the draft");
  const rows = ids.ensure([file, { ...old, category: "methods", title: { zh: "改名" } }, { ...old }]);
  assert.equal(rows[1].id, migrated.id);
  assert.equal(new Set(rows.map(item => item.id)).size, rows.length);
  const [replacement] = ids.ensure([{ ...migrated, file: "assets/resources/replaced.pdf" }]);
  assert.equal(replacement.id, migrated.id);
  const duplicate = ids.ensure([{ ...old }, { ...file, id: migrated.id }]);
  assert.notEqual(duplicate[0].id, migrated.id);
  assert.equal(duplicate[1].id, migrated.id);
});

test("manual IDs stay intact in the resource data and produce distinct portable filenames", () => {
  const names = ["survey", "Survey", "研究组/A & B?#%", "../index", "aux", "com1", "x".repeat(300)];
  const files = publicFiles(project(names.map(id => ({ ...article, id }))));
  assert.deepEqual(published(files).map(item => item.id), names);
  const paths = names.map(id => ids.path(id));
  assert.equal(new Set(paths.map(name => name.toLowerCase())).size, names.length);
  for (const path of paths) {
    assert.ok(files.has(path) && ids.validPage(path));
    assert.match(path, /^r\/[a-z0-9_~-]{1,96}\.html$/);
    assert.doesNotMatch(path, /^r\/(aux|com1)\.html$/i);
  }
  for (const path of ["index.html", "r/../index.html", "r/nested/file.html", "r/a.js", "r/test.html?x"]) {
    assert.ok(!ids.validPage(path));
  }
});

test("bilingual cards include static descriptions and a real image at the configured site path", () => {
  assert.equal(pagesBase("Chen/Chen.github.io"), "https://chen.github.io/");
  const subfolder = pagesBase("Chen/Research");
  assert.equal(subfolder, "https://chen.github.io/Research/");
  for (const language of ["zh", "en"]) {
    const siteUrl = language === "zh" ? "https://example.org/lab/people" : "";
    const base = siteUrl ? siteUrl + "/" : subfolder;
    const files = publicFiles(project([article, link], { language, siteUrl }), subfolder);
    assert.equal(tags(files, article.id)["og:type"], "article");
    assert.equal(tags(files, article.id)["og:description"],
      language === "zh" ? "第一周 阅读两份报告。" : "Week one Read both reports.");
    assert.equal(tags(files, link.id)["og:description"], link.description[language]);
    for (const item of [article, link]) {
      const meta = tags(files, item.id);
      assert.equal(meta["og:title"], item.title[language]);
      assert.equal(meta["og:url"], base + ids.path(item.id));
      assert.equal(meta["twitter:card"], "summary_large_image");
      for (const field of ["title", "description", "image"]) assert.equal(meta["twitter:" + field], meta["og:" + field]);
      const image = "assets/share/" + ids.slug(item.id) + ".png";
      assert.equal(meta["og:image"], base + image);
      assert.equal(files.get(image).subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    }
  }
  const portable = publicFiles(project([file]));
  const html = portable.get(ids.path(file.id)).toString();
  assert.match(html, /<base href="\.\.\/">/);
  assert.doesNotMatch(html, /localhost|127\.0\.0\.1/);
});

test("metadata cannot inject scripts or tags through a title, summary or author", () => {
  const title = { en: 'A & B $& </title><script>injected()</script>' };
  const description = { en: '"><meta name="injected" content="unexpected">' };
  const data = project([{ ...article, title, description }]);
  data.profile.name = { en: 'x"><script>injected()</script>' };
  const files = publicFiles(data, "https://example.org/");
  const head = tags(files, article.id);
  assert.equal(head["og:title"], "A &amp; B $&amp; &lt;/title&gt;&lt;script&gt;injected()&lt;/script&gt;");
  assert.match(head["og:description"], /^&quot;&gt;&lt;meta/);
  assert.match(head["og:site_name"], /^x&quot;&gt;&lt;script/);
  assert.doesNotMatch(files.get(ids.path(article.id)).toString(), /<script>injected|<meta name="injected"/);
});

test("removed and hidden resources leave no HTML, images, attachments or summaries in the export", () => {
  const secret = { ...file, id: "withdrawn", file: "assets/resources/withdrawn.csv", title: { en: "Unlisted sample" } };
  const site = "https://example.org/lab/";
  const before = publicFiles(project([secret, link]), site);
  assert.ok(before.has(ids.path(secret.id)) && before.has(secret.file));
  const removed = publicFiles(project([link]), site);
  const hidden = publicFiles(project([secret, link], { hidden: ["resources"] }), site);
  assert.ok(removed.has(ids.path(link.id)));
  assert.ok(![...hidden.keys()].some(path => path.startsWith("r/") || path.startsWith("assets/share/")));
  for (const files of [removed, hidden]) {
    for (const [path, bytes] of files) {
      assert.doesNotMatch(path, /withdrawn/);
      if (bytes) assert.ok(!bytes.includes("Unlisted sample"));
    }
    const missing = files.get("404.html").toString();
    assert.match(missing, /class="resource-missing"/);
    assert.ok(missing.includes(site + "#resources"));
  }
});
