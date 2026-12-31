import { MAX_AI_TEXT_LENGTH, type AiPrompt } from "@/lib/ai/provider";
import type { PracticeType } from "./types";

export const QUESTION_COUNT = 8;

const FOCUS: Record<PracticeType, string> = {
  PHONE_SCREEN:
    "a first call with a recruiter: motivation, a short overview of relevant experience, expectations and practical matters",
  TECHNICAL:
    "a technical interview: the professional knowledge and skills the job needs, with realistic problems from its daily work",
  BEHAVIORAL:
    "a behavioral interview: past situations that show how the candidate works, such as teamwork, conflict, mistakes and priorities",
  FINAL:
    "a final interview with a senior manager: judgement, goals, fit with the role and the first months in it",
};

const getInstructions = (type: PracticeType) =>
  `You help a candidate prepare for a job interview. The text describes the job. Write ${QUESTION_COUNT} different practice questions for ${FOCUS[type]}.

- question: one question an interviewer could really ask for this job, in one or two sentences.
- answerTips: what a good answer covers, in at most 35 words. Speak to the candidate. Do not write the answer for them, and do not invent facts about them, the company or the job.
- quote: a passage of at most 12 words that the question is based on, copied from the text character for character. Use null if the question is a general one.

Write in the main language of the text. Use plain text without Markdown or numbering. Do not ask about age, family, health, religion or other private matters.`;

const SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          answerTips: { type: "string" },
          quote: { type: ["string", "null"] },
        },
        required: ["question", "answerTips", "quote"],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
};

type Job = {
  jobTitle: string;
  responsibilities: string | null;
  requirements: string | null;
  jobDescription: string | null;
};

export type JobText = {
  /** What is sent to the AI service. */
  text: string;
  /** The same without JAT's own headings, for checking quotes. */
  passages: string[];
  /** Whether the end of the job description was left out to fit. */
  isShortened: boolean;
};

/**
 * Collects what the user saved about a job. Returns null if there is only a
 * title, which would give the same questions for every such job.
 */
export function getJobText(job: Job): JobText | null {
  if (!job.responsibilities && !job.requirements && !job.jobDescription) {
    return null;
  }
  let text = "";
  let isShortened = false;
  const passages: string[] = [];
  const add = (heading: string, value: string | null) => {
    if (!value) return;
    const start = `${text && "\n\n"}${heading}:\n`;
    const whole = value.normalize("NFC");
    const passage = whole
      .slice(0, MAX_AI_TEXT_LENGTH - text.length - start.length)
      // Half of a character that takes two places, such as an emoji.
      .replace(/[\uD800-\uDBFF]$/, "");
    isShortened ||= passage.length < whole.length;
    passages.push(passage);
    text += start + passage;
  };
  add("Job title", job.jobTitle);
  add("Main responsibilities", job.responsibilities);
  add("Main requirements", job.requirements);
  // Last, because only this one can be too long.
  add("Job description", job.jobDescription);
  return { text, passages, isShortened };
}

export function getPracticePrompt(type: PracticeType, text: string): AiPrompt {
  return {
    instructions: getInstructions(type),
    text,
    answer: { name: "practice_questions", schema: SCHEMA },
  };
}
