// The launcher hosts the editor itself. Closing the terminal also closes the server.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { lstatSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { get } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorServer, listenEditor, project } from "./editor.mjs";

const portHint = join(tmpdir(), "homepage-" + project + ".port");
const admin = port => "http://127.0.0.1:" + port + "/admin/";

// A project that started on a fallback port may still be running after the
// default port becomes free. The hint is optional and always verified over HTTP.
function lastPort() {
  try {
    const file = lstatSync(portHint);
    if (file.isFile() && file.size <= 5) return Number(readFileSync(portHint, "ascii"));
  } catch { /* First launch or no writable temporary directory. */ }
}

function rememberFallback(port) {
  try {
    const temp = portHint + "." + randomUUID();
    writeFileSync(temp, String(port), { flag: "wx", mode: 0o600 });
    renameSync(temp, portHint);
  } catch { /* Starting the editor does not require a writable cache. */ }
}

function sameProject(port) {
  return new Promise(resolve => {
    // Only probe the loopback address. Never follow redirects from another service.
    const request = get({
      host: "127.0.0.1", port, path: "/api/instance", agent: false,
      signal: AbortSignal.timeout(900)
    }, response => {
      response.on("error", () => resolve(false));
      if (response.statusCode !== 200) {
        response.destroy();
        return resolve(false);
      }
      let text = "";
      response.setEncoding("utf8");
      response.on("data", chunk => {
        text += chunk;
        if (text.length > 1024) {
          response.destroy();
          resolve(false);
        }
      });
      response.on("end", () => {
        try { resolve(JSON.parse(text).project === project); }
        catch { resolve(false); }
      });
    });
    request.on("error", () => resolve(false));
  });
}

function openBrowser(url) {
  if (process.env.NO_OPEN === "1") return;
  const manual = () => console.log("请在浏览器中打开 " + url);
  const platform = process.platform;
  const [command, args] = platform === "win32"
    ? [join(process.env.SystemRoot || "C:\\Windows", "System32", "rundll32.exe"), ["url.dll,FileProtocolHandler", url]]
    : platform === "darwin" ? ["/usr/bin/open", [url]] : ["xdg-open", [url]];
  if (platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) return manual();
  const child = spawn(command, args, { stdio: "ignore", windowsHide: true });
  child.on("error", manual);
  child.on("exit", code => { if (code !== 0) manual(); });
  child.unref();
}

function reuse(port) {
  console.log("此项目已在运行，主页管理 " + admin(port));
  openBrowser(admin(port));
}

async function start() {
  const preferred = Number(process.env.PORT || 4173);
  if (!Number.isInteger(preferred) || preferred < 1 || preferred > 65535) {
    throw Error("PORT 必须是 1 到 65535 之间的整数。");
  }
  const previous = lastPort();
  if (Number.isInteger(previous) && previous > 0 && previous <= 65535 &&
      previous !== preferred && await sameProject(previous)) return reuse(previous);

  // Bind first, then check the owner on collision. Two simultaneous launches
  // cannot both claim the same address or race between a probe and a bind.
  for (let port = preferred; port < preferred + 20 && port <= 65535; port++) {
    const server = createEditorServer();
    try {
      await once(listenEditor(server, port), "listening");
    } catch (error) {
      if (error.code !== "EADDRINUSE" && error.code !== "EACCES") throw error;
      if (await sameProject(port)) return reuse(port);
      continue;
    }
    if (port !== preferred || port !== 4173) rememberFallback(port);
    openBrowser(admin(port));
    return;
  }
  throw Error("附近的端口都已被占用。请设置其他 PORT 后再试。");
}

start().catch(error => {
  console.error("无法启动主页管理。", error.message);
  process.exitCode = 1;
});
