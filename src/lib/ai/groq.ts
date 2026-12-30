import type { AiFailure, AiPrompt, AiProvider, AiReply } from "./provider";

// Only type imports here: scripts/check-ai.mjs runs this file with plain Node.js.

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-120b";

const TIMEOUT_MS = 30_000;

// The free plan allows 8,000 tokens a minute. This leaves most of them for the
// question. It includes the model's own reasoning, not only the answer.
const MAX_ANSWER_TOKENS = 2_500;

// A longer wait than this means that a daily limit was reached.
const LONGEST_SHORT_WAIT_SECONDS = 120;

export const groq: AiProvider = {
  name: "Groq",
  isConfigured: () => Boolean(process.env.GROQ_API_KEY),
  ask,
};

async function ask(prompt: AiPrompt): Promise<AiReply> {
  try {
    // The time limit covers reading the answer too.
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: prompt.instructions },
          { role: "user", content: prompt.text },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { ...prompt.answer, strict: true },
        },
        reasoning_effort: "low",
        include_reasoning: false,
        max_completion_tokens: MAX_ANSWER_TOKENS,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      // Groq's error text can repeat what was sent, so only the status is kept.
      return {
        failure: getFailure(response),
        detail: `Groq answered ${response.status}`,
      };
    }
    return readAnswer(await response.text());
  } catch (error) {
    return {
      failure: "unavailable",
      detail: `No answer from Groq: ${getReason(error)}`,
    };
  }
}

/** Such as TimeoutError, or ENOTFOUND without a network connection. */
function getReason(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error";
  const { cause } = error;
  return cause instanceof Error && "code" in cause
    ? String(cause.code)
    : error.name;
}

function getFailure({ status, headers }: Response): AiFailure {
  if (status === 429) {
    const seconds = Number(headers.get("retry-after"));
    return seconds > LONGEST_SHORT_WAIT_SECONDS ? "used-up" : "busy";
  }
  if (status === 413) return "too-long";
  // 400 and 422 can also mean that the model's answer did not fit the shape.
  if (status === 400 || status === 422) return "bad-answer";
  if (status >= 500 || status === 498) return "unavailable";
  return "refused";
}

function readAnswer(body: string): AiReply {
  try {
    const choice = JSON.parse(body).choices[0];
    if (choice.finish_reason === "length") {
      return { failure: "bad-answer", detail: "Groq's answer was cut off" };
    }
    return { answer: JSON.parse(choice.message.content) };
  } catch {
    // The parser's own message would quote the answer.
    return { failure: "bad-answer", detail: "Groq's answer was not JSON" };
  }
}
