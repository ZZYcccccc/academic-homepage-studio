import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { accessSync, constants } from "node:fs";
import { fail } from "./store.mjs";

// Use a separate Internet password per working copy, never a github.com login.
const project = createHash("sha256").update(import.meta.dirname).digest("hex");
const identity = "protocol=https\nhost=publish.academic-homepage-studio.invalid\n" +
  `path=projects/${project}\nusername=homepage-publisher\n`;

function systemHelper() {
  if (process.platform !== "darwin") return null;
  for (const root of ["/Library/Developer/CommandLineTools", "/Applications/Xcode.app/Contents/Developer"]) {
    const binary = root + "/usr/libexec/git-core/git-credential-osxkeychain";
    try { accessSync(binary, constants.X_OK); } catch { continue; }
    // No shell, Git config, environment credentials or secrets in process arguments.
    return (action, input) => new Promise((resolve, reject) => {
      const child = execFile(binary, [action], { env: {}, timeout: 30000, maxBuffer: 16384 },
        (error, output) => error ? reject(error) : resolve(output));
      child.stdin.on("error", reject);
      child.stdin.end(input);
    });
  }
  return null;
}

const valid = token => typeof token === "string" && /^[\x21-\x7e]{1,4096}$/.test(token);

export function createPublishAccess({ helper = systemHelper() } = {}) {
  let session = "";
  let mode = "none";

  async function keychain(action, token = "") {
    const input = identity + (token ? "password=" + token + "\n" : "") + "\n";
    try {
      const output = await helper(action, input);
      if (action !== "get" || !output) return "";
      const password = output.split("\n").find(line => line.startsWith("password="))?.slice(9);
      if (valid(password)) return password;
    } catch { /* Keep helper errors and their output out of editor responses and logs. */ }
    fail(502, "keychain_error");
  }

  async function updateKeychain(action, token = "") {
    await keychain(action, token);
    if (await keychain("get") !== token) fail(502, "keychain_error");
  }

  return {
    canRemember: !!helper,
    get mode() { return mode; },
    async read() {
      if (session || !helper) return session;
      const token = await keychain("get");
      mode = token ? "keychain" : "none";
      return token;
    },
    async save(token, remember) {
      if (!valid(token)) fail(400, "github_token");
      if (remember && helper) {
        await updateKeychain("store", token);
        session = "";
        mode = "keychain";
      } else {
        if (mode === "keychain") await updateKeychain("erase");
        session = token;
        mode = "session";
      }
      return mode;
    },
    async clear() {
      if (helper && !session) await updateKeychain("erase");
      session = "";
      mode = "none";
    }
  };
}
