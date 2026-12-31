import dns from "node:dns";
import http, { type RequestListener } from "node:http";
import https from "node:https";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openPage } from "./open-page";

// The site for these tests runs on this computer, so its address counts as
// public here. All other addresses keep the real rules.
const SITE = "127.0.0.1";
vi.mock("./public-address", async (importOriginal) => {
  const { isPublicAddress } = await importOriginal<typeof import("./public-address")>();
  return {
    isPublicAddress: (address: string) => address === SITE || isPublicAddress(address),
  };
});

/** What each name leads to, one answer for each time it is looked up. */
let names: Record<string, string[][]>;
let site: http.Server;
let answer: RequestListener;
let visits: http.IncomingMessage[];
let log: ReturnType<typeof vi.spyOn>;

const page = (html: string): RequestListener => (_, response) => {
  response.setHeader("Content-Type", "text/html; charset=utf-8").end(html);
};
/** That JAT refused to connect, and did not only fail to. */
const expectRefusal = () =>
  expect(log).toHaveBeenLastCalledWith(
    expect.stringMatching(/not a public|not a web|unusual port|has a password/),
  );
const redirect =
  (to: string): RequestListener =>
  (_, response) => {
    response.writeHead(302, { Location: to }).end();
  };

beforeEach(async () => {
  log = vi.spyOn(console, "error").mockImplementation(() => {});
  visits = [];
  names = { "jobs.example": [[SITE]] };
  answer = page("<p>Job</p>");
  site = http.createServer((request, response) => {
    visits.push(request);
    answer(request, response);
  });
  await new Promise<void>((resolve) => site.listen(0, SITE, resolve));

  vi.spyOn(dns, "lookup").mockImplementation(((
    name: string,
    _: object,
    callback: (error: Error | null, addresses?: object[]) => void,
  ) => {
    const answers = names[name] ?? [];
    const found = answers.length > 1 ? answers.shift() : answers[0];
    if (!found) return callback(new Error("not found"));
    callback(
      null,
      found.map((address) => ({ address, family: address.includes(":") ? 6 : 4 })),
    );
  }) as unknown as typeof dns.lookup);

  // Only the port changes, because tests cannot use the normal one.
  const { get } = http;
  vi.spyOn(http, "get").mockImplementation(((url: URL, options: object) =>
    get(url, { ...options, port: (site.address() as AddressInfo).port })) as typeof http.get);
});

afterEach(async () => {
  vi.restoreAllMocks();
  site.closeAllConnections();
  await new Promise((resolve) => site.close(resolve));
});

it("opens a page and says who is asking", async () => {
  expect(await openPage("http://jobs.example/1?a=b")).toBe("<p>Job</p>");
  const [{ url, headers }] = visits;
  expect(url).toBe("/1?a=b");
  expect(headers.host).toMatch(/^jobs\.example/);
  expect(headers["user-agent"]).toMatch(/^JAT /);
  expect(headers.cookie).toBeUndefined();
});

it("reads old character sets", async () => {
  const html = Buffer.from([0x3c, 0x70, 0x3e, 0xca, 0xe8, 0xbf, 0xe2]);
  answer = (_, response) => {
    response.setHeader("Content-Type", "text/html; charset=windows-1251").end(html);
  };
  expect(await openPage("http://jobs.example")).toBe("<p>Київ");
  answer = (_, response) => {
    const meta = Buffer.from('<meta charset="windows-1251">');
    response.setHeader("Content-Type", "text/html").end(Buffer.concat([meta, html]));
  };
  expect(await openPage("http://jobs.example")).toMatch(/Київ$/);
});

it.each([
  "http://127.0.0.2/",
  "http://127.2/",
  "http://2130706434/",
  "http://0x7f000002/",
  "http://0177.0.0.2/",
  "http://169.254.169.254/latest/meta-data/",
  "http://[::1]/",
  "http://[::ffff:127.0.0.2]/",
  "http://jobs.example:8080/",
  "https://jobs.example:22/",
  "http://user:password@jobs.example/",
  "ftp://jobs.example/",
  "file:///etc/passwd",
])("does not connect to %s, given or from a redirect", async (address) => {
  const get = vi.spyOn(https, "get");
  expect(await openPage(address)).toBeNull();
  expectRefusal();
  expect(visits).toHaveLength(0);

  answer = redirect(address);
  expect(await openPage("http://jobs.example")).toBeNull();
  expectRefusal();
  expect(visits).toHaveLength(1);
  expect(get).not.toHaveBeenCalled();
});

it("does not connect to a name with any private address", async () => {
  names["inside.example"] = [["127.0.0.2"]];
  names["mixed.example"] = [[SITE, "10.0.0.1"]];
  names["six.example"] = [["::1"]];
  names["empty.example"] = [[]];
  for (const name of Object.keys(names).slice(1)) {
    expect(await openPage(`http://${name}`)).toBeNull();
    expectRefusal();
  }
  expect(visits).toHaveLength(0);

  answer = redirect("http://inside.example/");
  expect(await openPage("http://jobs.example")).toBeNull();
  expectRefusal();
  expect(visits).toHaveLength(1);
});

it("connects to the address it checked, even if the name changes", async () => {
  names["switch.example"] = [[SITE], ["127.0.0.2"]];
  expect(await openPage("http://switch.example")).toBe("<p>Job</p>");
  expect(dns.lookup).toHaveBeenCalledTimes(1);

  // A redirect to the same name checks it again.
  names["switch.example"] = [[SITE], ["127.0.0.2"]];
  answer = redirect("/next");
  expect(await openPage("http://switch.example")).toBeNull();
  expectRefusal();
  expect(visits).toHaveLength(2);
});

it("follows 3 redirects and no more", async () => {
  answer = (request, response) => {
    const step = Number(request.url!.slice(1));
    const handler = step > 0 ? redirect(`/${step - 1}`) : page("<p>End</p>");
    handler(request, response);
  };
  expect(await openPage("http://jobs.example/3")).toBe("<p>End</p>");
  expect(await openPage("http://jobs.example/4")).toBeNull();
});

it("refuses what is not a page", async () => {
  const answers: RequestListener[] = [
    (_, response) => response.writeHead(403, { "Content-Type": "text/html" }).end("No"),
    (_, response) => response.writeHead(200, { "Content-Type": "application/pdf" }).end("%"),
    (_, response) => response.writeHead(200).end("No type"),
    (_, response) =>
      response
        .writeHead(200, { "Content-Type": "text/html", "Content-Encoding": "gzip" })
        .end("zip"),
    (request) => request.socket.destroy(),
  ];
  for (answer of answers) expect(await openPage("http://jobs.example")).toBeNull();
  expect(visits).toHaveLength(answers.length);
  expect(await openPage("http://missing.example")).toBeNull();
});

it("stops reading a page that is too large", async () => {
  let isClosed = false;
  answer = (_, response) => {
    response.setHeader("Content-Type", "text/html");
    response.on("close", () => (isClosed = true));
    const send = () => {
      while (!response.destroyed && response.write("a".repeat(64 * 1024)));
    };
    response.on("drain", send);
    send();
  };
  expect(await openPage("http://jobs.example")).toBeNull();
  await vi.waitFor(() => expect(isClosed).toBe(true));
});

it("gives up on a slow site, also in the middle of a page", async () => {
  const { timeout } = AbortSignal;
  const limit = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => timeout(200));
  answer = () => {};
  expect(await openPage("http://jobs.example")).toBeNull();
  answer = (_, response) => {
    response.writeHead(200, { "Content-Type": "text/html" }).write("<p>Sta");
  };
  expect(await openPage("http://jobs.example")).toBeNull();
  expect(limit).toHaveBeenCalledWith(10_000);
});

it("does not put the address in the log", async () => {
  names["secret.example"] = [["10.0.0.1"]];
  await openPage("http://secret.example/token");
  expect(log).toHaveBeenCalledWith("Page not opened: not a public address");
});
