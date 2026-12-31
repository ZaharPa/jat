import dns from "node:dns";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { isPublicAddress } from "./public-address";

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const REDIRECTS = [301, 302, 303, 307, 308];

const HEADERS = {
  // Says who is asking. JAT does not pretend to be a browser.
  "User-Agent": "JAT job application tracker (opens one page when a user asks)",
  Accept: "text/html,application/xhtml+xml",
  // Compressed pages could be far larger than MAX_BYTES once unpacked.
  "Accept-Encoding": "identity",
};

/** Why a page was not opened. For the log only: it could tell a user about JAT's network. */
class PageError extends Error {}

/**
 * Opens a web page from an address that a user gave and returns its HTML, or
 * null if that fails. Such an address could point to private services that only
 * the server can reach (server-side request forgery), so JAT connects to public
 * addresses only. Sends no cookies and nothing about the user.
 */
export async function openPage(address: string): Promise<string | null> {
  try {
    // One time limit for everything, with redirects and reading the page.
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let url = new URL(address);
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const response = await request(url, signal);
      const { statusCode = 0, headers } = response;
      if (!REDIRECTS.includes(statusCode) || !headers.location) {
        return await readPage(response);
      }
      response.destroy();
      // The next round checks the new address from the start.
      url = new URL(headers.location, url);
    }
    throw new PageError("too many redirects");
  } catch (error) {
    console.error(`Page not opened: ${getReason(error)}`);
    return null;
  }
}

/** Without the address, which is the user's own business. */
function getReason(error: unknown): string {
  if (error instanceof PageError) return error.message;
  if (!(error instanceof Error)) return "unknown error";
  return "code" in error ? `${error.name} ${error.code}` : error.name;
}

function request(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  checkUrl(url);
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    client
      // Without an agent, each request makes a new, checked connection.
      .get(url, { agent: false, headers: HEADERS, lookup: lookUpPublic, signal })
      .on("response", resolve)
      .on("error", reject);
  });
}

function checkUrl(url: URL) {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new PageError("not a web address");
  }
  if (url.username || url.password) throw new PageError("has a password");
  // Empty for the protocol's normal port. Others are often internal services.
  if (url.port) throw new PageError("unusual port");
  // Node.js does not look up an IP address, so lookUpPublic never sees it.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !isPublicAddress(host)) {
    throw new PageError("not a public address");
  }
}

/**
 * Finds the addresses behind a name, for Node.js to connect to. Checking them
 * here means that the name cannot lead elsewhere between check and connection.
 */
const lookUpPublic: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true }, (error, addresses) => {
    if (error) return callback(error, "");
    if (
      addresses.length === 0 ||
      !addresses.every(({ address }) => isPublicAddress(address))
    ) {
      return callback(new PageError("not a public address"), "");
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

async function readPage(response: IncomingMessage): Promise<string> {
  const { statusCode, headers } = response;
  const type = headers["content-type"] ?? "";
  const encoding = headers["content-encoding"] ?? "identity";
  const problem =
    (statusCode !== 200 && `the site answered ${statusCode}`) ||
    (!/^(text\/html|application\/xhtml\+xml)\s*(;|$)/i.test(type) && "not a page") ||
    (encoding !== "identity" && "compressed");
  if (problem) {
    response.destroy();
    throw new PageError(problem);
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response as AsyncIterable<Buffer>) {
    size += chunk.length;
    // Leaving the loop closes the connection.
    if (size > MAX_BYTES) throw new PageError("too large");
    chunks.push(chunk);
  }
  return decode(Buffer.concat(chunks), type);
}

/** Reads the bytes in the character set that the site or the page names. */
function decode(bytes: Buffer, contentType: string): string {
  const pattern = /charset\s*=\s*["']?([\w-]+)/i;
  const start = bytes.toString("latin1", 0, 1024);
  const name = (pattern.exec(contentType) ?? pattern.exec(start))?.[1] ?? "utf-8";
  try {
    return new TextDecoder(name).decode(bytes);
  } catch {
    // No such character set.
    return new TextDecoder().decode(bytes);
  }
}
