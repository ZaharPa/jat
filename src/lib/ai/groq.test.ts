import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { groq } from "./groq";

const prompt = {
  instructions: "Name the job title.",
  text: "Private text",
  answer: { name: "job", schema: { type: "object" } },
};

const fetchMock = vi.fn<typeof fetch>();

const reply = (content: string, finishReason = "stop") =>
  Response.json({
    choices: [{ message: { content }, finish_reason: finishReason }],
  });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GROQ_API_KEY", "test-key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("is configured only with a key", () => {
  expect(groq.isConfigured()).toBe(true);
  vi.stubEnv("GROQ_API_KEY", "");
  expect(groq.isConfigured()).toBe(false);
});

it("sends the prompt and returns the parsed answer", async () => {
  fetchMock.mockResolvedValue(reply('{"jobTitle":"Developer"}'));

  expect(await groq.ask(prompt)).toEqual({ answer: { jobTitle: "Developer" } });

  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
  expect(init?.headers).toMatchObject({ Authorization: "Bearer test-key" });
  expect(init?.signal).toBeInstanceOf(AbortSignal);
  expect(JSON.parse(String(init?.body))).toMatchObject({
    messages: [
      { role: "system", content: prompt.instructions },
      { role: "user", content: prompt.text },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "job", strict: true, schema: { type: "object" } },
    },
  });
});

it.each([
  [429, { "retry-after": "7" }, "busy"],
  [429, {}, "busy"],
  [429, { "retry-after": "3600" }, "used-up"],
  [413, {}, "too-long"],
  [400, {}, "bad-answer"],
  [401, {}, "refused"],
  [404, {}, "refused"],
  [498, {}, "unavailable"],
  [503, {}, "unavailable"],
])("turns status %i %o into %s", async (status, headers, failure) => {
  fetchMock.mockResolvedValue(
    new Response('{"error":{"message":"Private text"}}', { status, headers }),
  );

  expect(await groq.ask(prompt)).toEqual({
    failure,
    detail: `Groq answered ${status}`,
  });
});

it.each([
  ["cut off", () => reply('{"jobTitle":"Priv', "length")],
  ["not JSON", () => reply("Private text")],
  ["without an answer", () => Response.json({ choices: [] })],
])("refuses a reply %s, without quoting it", async (_name, getReply) => {
  fetchMock.mockResolvedValue(getReply());

  const result = await groq.ask(prompt);
  expect(result.failure).toBe("bad-answer");
  expect(JSON.stringify(result)).not.toContain("Priv");
});

it("reports a time-out and a lost connection", async () => {
  fetchMock.mockRejectedValueOnce(new DOMException("", "TimeoutError"));
  expect(await groq.ask(prompt)).toEqual({
    failure: "unavailable",
    detail: "No answer from Groq: TimeoutError",
  });

  const cause = Object.assign(new Error(), { code: "ENOTFOUND" });
  fetchMock.mockRejectedValueOnce(new TypeError("fetch failed", { cause }));
  expect(await groq.ask(prompt)).toEqual({
    failure: "unavailable",
    detail: "No answer from Groq: ENOTFOUND",
  });
});
