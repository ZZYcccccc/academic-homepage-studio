import assert from "node:assert/strict";
import { test } from "node:test";
import { isIP } from "node:net";
import { checkLink } from "../tools/link-check.mjs";

// Each test supplies both network functions. No DNS or HTTP requests are made.
const page = "https://example.org/paper?q=a#section";
const answer = address => ({ address, family: isIP(address) });
const ipv4 = answer("93.184.216.34");
const ipv6 = answer("2606:4700:4700::1111");
function fixture(replies = [], addresses = [ipv4]) {
  const names = [], calls = [];
  const lookup = async host => {
    names.push(host);
    return addresses;
  };
  const request = async (url, options) => {
    calls.push({ href: url.href, options });
    return replies[calls.length - 1];
  };
  return { lookup, request, names, calls };
}

test("only a definitive missing or gone response marks a saved link broken", async () => {
  for (const [state, codes] of [
    ["ok", [200, 204, 206]],
    ["broken", [404, 410]],
    ["uncertain", [301, 304, 401, 403, 405, 429, 500, 502, 503]]
  ]) {
    for (const code of codes) {
      const io = fixture([{ code }]);
      assert.deepEqual(await checkLink(page, io), { state, code });
      assert.equal(io.calls.length, 1);
      assert.equal(io.calls[0].href, "https://example.org/paper?q=a");
    }
  }
});

test("unsupported targets, literals, credentials and nonstandard ports skip DNS entirely", async () => {
  const io = fixture();
  for (const input of ["", null, "/paper", "ftp://example.org", "https://user:pass@example.org",
    "http://localhost/", "http://intranet/", "https://files.local", "https://app.internal",
    "https://example.org:8080", "https://[::1]", "http://127.1", "http://0x7f000001", "https://93.184.216.34"]) {
    assert.deepEqual(await checkLink(input, io), { state: "skipped" });
  }
  assert.deepEqual(io.names, []);
  assert.deepEqual(io.calls, []);
});

test("one non-public answer disqualifies the entire set, including IPv6 aliases and transitional addresses", async () => {
  for (const address of ["0.0.0.0", "127.0.0.1", "169.254.169.254", "10.1.1.1", "172.22.0.1",
    "192.168.0.2", "100.64.0.2", "203.0.113.1", "224.1.1.1", "255.255.255.255", "::", "::1", "fd00::1",
    "fe80::1", "::ffff:127.0.0.1", "64:ff9b::1", "2001:db8::7", "2002:7f00:1::", "3fff::1", "ff02::1"]) {
    const io = fixture([], [ipv4, answer(address)]);
    assert.deepEqual(await checkLink(page, io), { state: "skipped" }, address);
    assert.equal(io.calls.length, 0);
  }
});

test("relative and cross-host redirects pin fresh validated addresses and forward no credentials", async () => {
  const io = fixture([{ code: 301, location: "/new" }, { code: 307, location: "https://www.example.org/final" },
    { code: 200 }]);
  const addresses = [ipv4, ipv6, ipv4];
  io.lookup = async host => {
    io.names.push(host);
    return [addresses[io.names.length - 1]];
  };
  assert.deepEqual(await checkLink(page, io), { state: "ok", code: 200 });
  assert.deepEqual(io.names, ["example.org", "example.org", "www.example.org"]);
  assert.deepEqual(io.calls.map(c => c.href), [
    "https://example.org/paper?q=a", "https://example.org/new", "https://www.example.org/final"
  ]);
  io.calls.forEach(({ options }, i) => {
    assert.equal(options.agent, false);
    assert.equal(options.family, addresses[i].family);
    assert.deepEqual(Object.keys(options.headers), ["User-Agent"]);
    let pinned;
    options.lookup(io.names[i], {}, (error, address, family) => { pinned = { error, address, family }; });
    assert.deepEqual(pinned, { error: null, ...addresses[i] });
  });
});

test("unsafe redirects are skipped, loops and long redirect chains are inconclusive", async () => {
  for (const location of ["file:///tmp/notes", "http://example.org/", "https://user@example.org/",
    "//127.0.0.1/", "//example.org:1234/", "//other.example.org/a"]) {
    const io = fixture([{ code: 302, location }]);
    io.lookup = async host => host === "example.org" ? [ipv4] : [answer("192.168.1.2")];
    assert.deepEqual(await checkLink(page, io), { state: "skipped" });
    assert.equal(io.calls.length, 1);
  }
  const loop = fixture([{ code: 308, location: "#other" }]);
  assert.deepEqual(await checkLink(page, loop), { state: "uncertain" });
  assert.equal(loop.calls.length, 1);
  const chain = fixture(Array.from({ length: 6 }, (_, i) => ({ code: 302, location: "/" + i })));
  assert.deepEqual(await checkLink(page, chain), { state: "uncertain" });
  assert.equal(chain.calls.length, 5);
});

test("network errors and timeouts remain uncertain and a late DNS answer cannot start a request", async () => {
  for (const key of ["lookup", "request"]) {
    const io = fixture();
    io[key] = async () => { throw new Error("unavailable"); };
    assert.deepEqual(await checkLink(page, io), { state: "uncertain" });
  }
  const slow = fixture();
  let finish;
  slow.lookup = () => new Promise(resolve => { finish = resolve; });
  assert.deepEqual(await checkLink(page, { ...slow, timeout: 5 }), { state: "uncertain" });
  finish([ipv4]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(slow.calls.length, 0);
  const pending = fixture([new Promise(() => {})]);
  assert.deepEqual(await checkLink(page, { ...pending, timeout: 5 }), { state: "uncertain" });
  assert.equal(pending.calls[0].options.signal.aborted, true);
});
