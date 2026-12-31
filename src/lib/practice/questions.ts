import { MAX_AI_TEXT_LENGTH } from "@/lib/ai/provider";
import { findQuote } from "@/lib/vacancies/find-quote";
import { isObject } from "@/lib/vacancies/suggestions";
import { QUESTION_COUNT } from "./prompt";

/** Saved as JSON in PracticeSet, so older sets keep the shape they had. */
export type PracticeQuestion = {
  question: string;
  answerTips: string;
  /** The job's own words that the question is based on. */
  quote: string | null;
};

// Fewer than this are not worth replacing a saved set for.
const MIN_QUESTIONS = 4;
const MAX_QUESTION_LENGTH = 500;
const MAX_TIPS_LENGTH = 1_000;

const readLine = (value: unknown, maxLength: number): string | null => {
  if (typeof value !== "string") return null;
  // PostgreSQL fails on the first character.
  const line = value.replaceAll("\0", "").replace(/\s+/g, " ").trim();
  return line && line.length <= maxLength ? line : null;
};

/**
 * Checks AI's answer. Removes quotes that are not in the passages, and returns
 * null if too few questions are usable. The passages must be in NFC form.
 */
export function readQuestions(
  answer: unknown,
  passages: string[],
): PracticeQuestion[] | null {
  if (!isObject(answer) || !Array.isArray(answer.questions)) return null;

  const findInJob = (quote: unknown): string | null => {
    if (typeof quote !== "string") return null;
    for (const passage of passages) {
      const found = findQuote(passage, quote.normalize("NFC"));
      if (found) return found.replace(/\s+/g, " ");
    }
    return null;
  };

  const questions = new Map<string, PracticeQuestion>();
  for (const item of answer.questions.filter(isObject)) {
    const question = readLine(item.question, MAX_QUESTION_LENGTH);
    const answerTips = readLine(item.answerTips, MAX_TIPS_LENGTH);
    if (!question || !answerTips || questions.has(question)) continue;
    questions.set(question, { question, answerTips, quote: findInJob(item.quote) });
  }
  if (questions.size < MIN_QUESTIONS) return null;
  return [...questions.values()].slice(0, QUESTION_COUNT);
}

/**
 * Checks questions from a file that the user downloaded earlier. Returns null if
 * any is not as readQuestions() makes them, except that quotes are not compared
 * with the job, which can have changed since.
 */
export function readSavedQuestions(value: unknown): PracticeQuestion[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length === 0 || value.length > QUESTION_COUNT) return null;

  const questions: PracticeQuestion[] = [];
  for (const item of value) {
    if (!isObject(item)) return null;
    const question = readLine(item.question, MAX_QUESTION_LENGTH);
    const answerTips = readLine(item.answerTips, MAX_TIPS_LENGTH);
    const quote = readLine(item.quote, MAX_AI_TEXT_LENGTH);
    if (!question || !answerTips || (item.quote && !quote)) return null;
    questions.push({ question, answerTips, quote });
  }
  return questions;
}
