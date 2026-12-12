import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublishAccess } from "../tools/publish-access.mjs";

// All cases inject a fake helper, including on macOS. Never touch a real Keychain.
const token = "placeholder-token";
function fakeKeychain() {
  let stored = "";
  const calls = [];
  const helper = async (action, input) => {
    calls.push({ action, input });
    if (action === "get") return stored ? "password=" + stored + "\n" : "";
    if (action === "store") stored = input.match(/^password=(.+)$/m)[1];
    if (action === "erase") stored = "";
    return "";
  };
  return { helper, calls };
}

test("a dedicated Keychain entry survives a restart and can be disconnected", async () => {
  const { helper, calls } = fakeKeychain();
  const access = createPublishAccess({ helper });
  assert.equal(access.canRemember, true);
  assert.equal(await access.read(), "");
  assert.equal(access.mode, "none");
  assert.equal(await access.save(token, true), "keychain");
  const restarted = createPublishAccess({ helper });
  assert.equal(await restarted.read(), token);
  assert.equal(restarted.mode, "keychain");
  await restarted.clear();
  assert.equal(restarted.mode, "none");
  assert.equal(await access.read(), "");
  const identity = calls[0].input;
  assert.match(identity, /^protocol=https\nhost=publish\.academic-homepage-studio\.invalid\npath=projects\/[0-9a-f]{64}\nusername=homepage-publisher\n\n$/);
  for (const { action, input } of calls) {
    assert.equal(input, action === "store" ? identity.slice(0, -1) + "password=" + token + "\n\n" : identity);
  }
});

test("session-only storage also works without a helper and is never serialized", async () => {
  for (const helper of [null, fakeKeychain().helper]) {
    const access = createPublishAccess({ helper });
    assert.equal(access.canRemember, !!helper);
    assert.equal(await access.save(token, !helper), "session");
    assert.equal(await access.read(), token);
    assert(!JSON.stringify(access).includes(token));
    assert.equal(await createPublishAccess({ helper }).read(), "");
    await access.clear();
    assert.equal(await access.read(), "");
    assert.equal(access.mode, "none");
  }
});

test("switching from Keychain to temporary storage removes the persistent entry", async () => {
  const { helper } = fakeKeychain();
  const access = createPublishAccess({ helper });
  await access.save(token, true);
  await access.save("temporary", false);
  assert.equal(await access.read(), "temporary");
  assert.equal(await createPublishAccess({ helper }).read(), "");
});

test("do not report successful persistence or deletion if the helper silently ignored the change", async () => {
  const helper = async action => action === "get" ? "password=unchanged\n" : "";
  const access = createPublishAccess({ helper });
  assert.equal(await access.read(), "unchanged");
  await assert.rejects(access.save(token, true), { status: 502, message: "keychain_error" });
  await assert.rejects(access.clear(), { status: 502, message: "keychain_error" });
  assert.equal(access.mode, "keychain");
});

test("reject malformed inputs and mask helper output on failure", async () => {
  const access = createPublishAccess({ helper: async () => { throw Error("failed " + token); } });
  for (const bad of ["", null, "a\nhost=github.com", "a\rb", "a\0b"]) {
    await assert.rejects(access.save(bad, true), { status: 400, message: "github_token" });
  }
  for (const result of [access.read(), access.save(token, true), access.clear(),
    createPublishAccess({ helper: async () => "broken " + token }).read()]) {
    await assert.rejects(result, { status: 502, message: "keychain_error" });
  }
  assert.equal(await access.save(token, false), "session");
  assert.equal(await access.read(), token);
});
