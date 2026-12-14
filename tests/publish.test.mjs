import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { createPublishAccess } from "../tools/publish-access.mjs";

const repository = "octocat/portfolio";
const branch = "public-site";
const repo = { id: 123, full_name: repository, default_branch: branch, private: false,
  archived: false, permissions: { push: true }, has_pages: false };
const base = "https://api.github.com/repos/" + repository;
const fake = "github_pat_" + "test_only_".repeat(3);
const session = () => createPublishAccess({ helper: null });
const action = (name, values = {}) => new URLSearchParams({ action: name, ...values });
const connect = (name = repository) => action("connect", { repository: name, token: fake });

async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "homepage-publish-"));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const visit = ["assets/resource-ids.js", "assets/qrcode.js", "assets/qrcode-LICENSE.txt", "assets/share.js", "assets/share.css",
    "index.html","style.css","site.js","LICENSE","assets/avatar.svg","assets/roboto.css",
    "assets/roboto-LICENSE.txt","assets/social-icons.js","assets/simple-icons-LICENSE.md", "assets/resource-types.js", "assets/markdown.css", "assets/marked.umd.js", "assets/marked-LICENSE.md",
    "assets/math.js", "assets/katex/katex.min.js", "assets/katex/katex.min.css", "assets/katex/LICENSE.txt",
  "assets/pdf-reader.css", "assets/pdf-reader.js", "assets/pdf-search.js",
  "assets/pdfjs/pdf.min.js", "assets/pdfjs/pdf.worker.min.js", "assets/pdfjs/LICENSE.txt",
  "assets/pdfjs/cmaps.bin", "assets/pdfjs/standard_fonts.bin", "assets/pdfjs/wasm.bin"];
  const scripts = ["404.html", "content.js","content/publications.js","content/news.js","content/resources.js"];
  for (const name of [...visit, ...scripts, "assets/private.pdf"]) {
    const file = join(root, name);
    mkdirSync(dirname(file), {recursive:true});
    if (["assets/resource-ids.js", "assets/resource-types.js"].includes(name)) {
      copyFileSync(new URL("../" + name, import.meta.url), file);
    } else writeFileSync(file, name);
  }
  mkdirSync(join(root, "tools"));
  for (const module of ["store","versions","export","share","share-image","publish","publish-sync","publish-access"]) {
    const name = "tools/" + module + ".mjs";
    copyFileSync(new URL("../" + name, import.meta.url),join(root, name));
  }
  const load = module => import(pathToFileURL(join(root,"tools",module + ".mjs")).href);
  const { revision } = await load("store");
  const { createPublisher: create } = await load("publish");
  return { root, create, revision, visit, scripts };
}

test("no preset target, disallow invalid URLs and verify credentials without exposing them", async t => {
  const { create, root } = await fixture(t);
  const access = session();
  let mode = "error";
  const calls = [];
  const publish = create({ access, send: async (url, options) => {
    calls.push({url, options});
    if (mode === "error") throw new Error(fake);
    if (mode === "denied") return new Response(fake, {status:401});
    return Response.json(repo);
  } });
  const info = () => publish(action("status"));
  assert.equal((await info()).repository, "");
  for (const bad of ["","one","https://example.com/a/b","owner/..","owner/project?x","owner/repo/branch",
      "https://github.com@other.org/octocat/repo","abc/%2e%2e"]) {
    await assert.rejects(publish(connect(bad)), { message:"invalid_repository" });
  }
  await assert.rejects(publish(action("connect", { repository, token:"invalid" })), {message:"github_token"});
  assert.equal(calls.length, 0);
  await assert.rejects(publish(connect()), {message:"github_network"});
  mode = "denied";
  await assert.rejects(publish(connect()), {message:"github_auth"});
  assert.equal(await access.read(), "");
  mode = "ok";
  const result = await publish(connect("https://github.com/" + repository + ".git"));
  assert.equal(result.mode, "session");
  assert.equal(result.repository, repository);
  assert.equal(result.branch, branch);
  assert(!JSON.stringify(await info()).includes(fake));
  assert(!readFileSync(join(root,".homepage-publish.json"),"utf8").includes(fake));
  assert.equal((await publish(action("disconnect"))).mode, "none");
  assert.equal(await access.read(), "");
  for (const {url, options} of calls) {
    assert.equal(url, base);
    assert.equal(options.method, "GET");
    assert.equal(options.headers.Authorization, "Bearer " + fake);
    assert.equal(options.redirect, "error");
  }
});

test("validate identity, visibility, permissions and default branch before binding", async t => {
  const { create } = await fixture(t);
  for (const [patch, message] of [
    [{private:true},"github_public"], [{archived:true},"github_public"],
    [{full_name:"octocat/different"},"target_changed"], [{default_branch:"../main"},"target_changed"],
    [{permissions:{push:false}},"github_permission"], [{object_format:"sha256"},"github_format"]
  ]) {
    const access = session();
    const publish = create({access, send:async () => Response.json({...repo,...patch})});
    await assert.rejects(publish(connect()), {message});
    assert.equal(await access.read(), "");
  }
});

test("only one connection change can run at once", async t => {
  const { create } = await fixture(t);
  const { promise, resolve } = Promise.withResolvers();
  const publish = create({ access: session(), send: () => promise });
  const pending = publish(connect());
  await assert.rejects(publish(action("disconnect")), {message:"publish_busy"});
  resolve(new Response("", {status:401}));
  await assert.rejects(pending, {message:"github_auth"});
  assert.equal((await publish(action("status"))).mode, "none");
});

test("sync the ZIP allowlist, validate target and persist per-repository state", async t => {
  const { create, revision, root, visit, scripts } = await fixture(t);
  const data = {
    profile:{name:{zh:"测试"},bio:{en:[]},settings:{hidden:["resources"],language:"en",theme:"light"}},
    education:[],experience:[],socialLinks:{},teaching:[],studentGroups:[],paperSearch:{},
    publications:[],newsItems:[],resourceCategories:{other:{zh:"其他"}},
    resources:[{title:{zh:"不公开"},file:"assets/private.pdf"}]
  };
  let head = "a".repeat(40);
  let remote = repo;
  let entries = [];
  const blobs = [];
  const send = async (url, {method,body,headers}) => {
    assert.equal(headers.Authorization, "Bearer " + fake);
    const path = url.slice(base.length);
    if (method === "GET" && path === "") return Response.json(remote);
    if (method === "GET" && path === "/git/ref/heads/" + branch) return Response.json({object:{sha:head}});
    if (method === "GET" && path === "/git/trees/" + head + "?recursive=1")
      return Response.json({sha:"f".repeat(40),tree:entries,truncated:false});
    const payload = JSON.parse(body);
    if (method === "POST" && path === "/git/blobs") {
      const bytes = Buffer.from(payload.content,"base64");
      blobs.push(bytes.toString());
      return Response.json({sha:createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex")});
    }
    if (method === "POST" && path === "/git/trees") {
      entries = payload.tree;
      return Response.json({sha:"b".repeat(40)});
    }
    if (method === "POST" && path === "/git/commits") return Response.json({sha:"c".repeat(40)});
    if (method === "PATCH" && path === "/git/refs/heads/" + branch) {
      head = payload.sha;
      return Response.json({object:{sha:head}});
    }
    assert.fail("unexpected path");
  };
  const access = session();

  const publish = create({access,send});
  const form = action("publish",{repository,branch,revision:"outdated",data:JSON.stringify(data)});
  await assert.rejects(publish(form),{message:"conflict"});
  form.set("revision", revision());
  await assert.rejects(publish(form),{message:"connect_required"});
  await publish(connect());
  remote = {...repo,id:999};
  await assert.rejects(publish(form),{message:"target_changed"});
  remote = {...repo,default_branch:"other"};
  await assert.rejects(publish(form),{message:"target_changed"});
  remote = repo;
  form.set("repository","octocat/different");
  await assert.rejects(publish(form),{message:"target_changed"});
  form.set("repository",repository);
  assert.equal((await publish(form)).changed,visit.length + scripts.length + 1);
  assert.deepEqual(entries.map(row=>row.path).sort(), [...visit,...scripts,".nojekyll"].sort());
  assert.doesNotMatch(blobs.join(""),/private.pdf|不公开|github_pat_/);
  const text = readFileSync(join(root,".homepage-publish.json"),"utf8");
  assert.equal(JSON.parse(text).commit,head);
  assert(!text.includes(fake));
  assert.equal((await create({access,send})(form)).changed,0);
  assert.equal(blobs.length,visit.length + scripts.length + 1);
  await publish(action("disconnect"));
  await assert.rejects(publish(form), {message:"connect_required"});
  await publish(connect());
  assert.equal(JSON.parse(readFileSync(join(root,".homepage-publish.json"),"utf8")).commit,head);
});
