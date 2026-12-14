// Called by the editor for one saved resource. Never load subresources,
// forward browser credentials or expose response content to the editor.
import { lookup as resolveHost } from "node:dns/promises";
import { get as httpGet } from "node:http";
import { get as httpsGet } from "node:https";
import { BlockList, isIP } from "node:net";
import types from "../assets/resource-types.js";

const reserved = new BlockList();
for (const range of [
  "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "168.63.129.16/32", "169.254.0.0/16",
  "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.31.196.0/24", "192.52.193.0/24",
  "192.88.99.0/24", "192.168.0.0/16", "192.175.48.0/24", "198.18.0.0/15", "198.51.100.0/24",
  "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4",
  "2001::/23", "2001:db8::/32", "2002::/16", "2620:4f:8000::/48", "3fff::/20"
]) {
  const [address, prefix] = range.split("/");
  reserved.addSubnet(address, Number(prefix), "ipv" + isIP(address));
}
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");

function publicAddress({ address, family }) {
  if (![4, 6].includes(family) || family !== isIP(address) || address.includes("%")) return false;
  if (family === 6 && !globalV6.check(address, "ipv6")) return false;
  return !reserved.check(address, "ipv" + family);
}

function ordinaryPage(url) {
  if (!url || url.port || url.href.length > 8192) return false;
  const host = url.hostname;
  return /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(host) &&
    !/\.(?:localhost|local|localdomain|internal|lan|home|arpa|test|invalid|example|onion|alt)$/.test(host);
}

// Some sites reject HEAD but serve the page. Stop the GET at its headers.
function headers(url, options) {
  const get = url.protocol === "https:" ? httpsGet : httpGet;
  return new Promise((resolve, reject) => {
    get(url, options, response => {
      resolve({ code: response.statusCode, location: response.headers.location });
      response.destroy();
    }).once("error", reject);
  });
}

async function inspect(value, lookup, request, signal) {
  let url = types.webURL(value);
  const seen = new Set();
  while (seen.size < 5) {
    if (!ordinaryPage(url)) return { state: "skipped" };
    url.hash = "";
    if (seen.has(url.href)) break;
    seen.add(url.href);
    const addresses = await lookup(url.hostname, { all: true });
    signal.throwIfAborted();
    if (!addresses.length) break;
    if (!addresses.every(publicAddress)) return { state: "skipped" };
    // Use the validated answer directly while retaining the original hostname
    // for HTTP and TLS. Repeat validation separately for every redirect.
    const { address, family } = addresses.find(a => a.family === 4) || addresses[0];
    const { code, location } = await request(url, {
      signal, agent: false, family, autoSelectFamily: false,
      headers: { "User-Agent": "Academic-Homepage-Studio/LinkCheck" },
      lookup: (_host, _options, done) => done(null, address, family)
    });
    signal.throwIfAborted();
    if (code >= 200 && code < 300) return { state: "ok", code };
    if (code === 404 || code === 410) return { state: "broken", code };
    if (![301, 302, 303, 307, 308].includes(code) || !location) return { state: "uncertain", code };
    const next = types.webURL(new URL(location, url).href);
    if (url.protocol === "https:" && next?.protocol === "http:") return { state: "skipped" };
    url = next;
  }
  return { state: "uncertain" };
}

export async function checkLink(value, { lookup = resolveHost, request = headers, timeout = 8000 } = {}) {
  const controller = new AbortController();
  // DNS lookup itself cannot be cancelled. Bound the entire operation and
  // prevent late DNS answers from starting a connection after the deadline.
  let timer;
  const deadline = new Promise(resolve => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ state: "uncertain" });
    }, timeout);
  });
  try {
    return await Promise.race([inspect(value, lookup, request, controller.signal), deadline]);
  } catch {
    return { state: "uncertain" };
  } finally {
    clearTimeout(timer);
  }
}
