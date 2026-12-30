import type { AiPrompt } from "@/lib/ai/provider";

export type JobAnalysisAnswer = {
  /** Null if the text does not describe a job. */
  summary: string | null;
  /** Can be empty, because not every description names any. */
  requirements: string[];
};

const MAX_SUMMARY_LENGTH = 2_000;
const MAX_REQUIREMENTS = 12;
const MAX_REQUIREMENT_LENGTH = 500;

const INSTRUCTIONS = `You help a job seeker understand a job description.
- summary: two to four short sentences on what the job is, what the person would do, and any conditions such as location, contract or pay. Use null if the text does not describe a job.
- requirements: the main skills, experience and qualifications asked for, most important first, at most 10, a few words each. Start an optional one with "Nice to have:". Use an empty list if there are none.
Use only what the text says. Do not guess or add advice. Write plain text without Markdown, in the main language of the text.`;

/** Only the description is sent: nothing else about the application or user. */
export function getJobAnalysisPrompt(jobDescription: string): AiPrompt {
  return {
    instructions: INSTRUCTIONS,
    text: jobDescription,
    answer: {
      name: "job_analysis",
      schema: {
        type: "object",
        properties: {
          summary: { type: ["string", "null"] },
          requirements: { type: "array", items: { type: "string" } },
        },
        required: ["summary", "requirements"],
        additionalProperties: false,
      },
    },
  };
}

/** PostgreSQL fails on the removed character. */
const tidy = (text: string) => text.replaceAll("\0", "").trim();

/** Checks the AI's answer. Returns null if JAT cannot use it. */
export function parseJobAnalysis(answer: unknown): JobAnalysisAnswer | null {
  if (typeof answer !== "object" || answer === null) return null;
  const { summary, requirements } = answer as Record<string, unknown>;
  if (summary === null) return { summary: null, requirements: [] };
  if (typeof summary !== "string" || !Array.isArray(requirements)) return null;
  if (!requirements.every((item) => typeof item === "string")) return null;

  const tidySummary = tidy(summary);
  const items = requirements.map(tidy).filter(Boolean);
  if (!tidySummary || tidySummary.length > MAX_SUMMARY_LENGTH) return null;
  if (items.some((item) => item.length > MAX_REQUIREMENT_LENGTH)) return null;

  return {
    summary: tidySummary,
    requirements: items.slice(0, MAX_REQUIREMENTS),
  };
}
