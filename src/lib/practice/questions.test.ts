import { expect, it } from "vitest";
import { MAX_AI_TEXT_LENGTH } from "@/lib/ai/provider";
import { getJobText, getPracticePrompt } from "./prompt";
import { readQuestions } from "./questions";
import { PRACTICE_TYPES } from "./types";

const job = {
  jobTitle: "Developer",
  responsibilities: null,
  requirements: "- React",
  jobDescription: "You build\npages.",
};
const items = (count: number, fields: object = {}) =>
  Array.from({ length: count }, (_, index) => ({
    question: `Question ${index}?`,
    answerTips: "Tips",
    quote: null,
    ...fields,
  }));

it("collects what is known about the job", () => {
  expect(getJobText(job)).toEqual({
    text: "Job title:\nDeveloper\n\nMain requirements:\n- React\n\nJob description:\nYou build\npages.",
    passages: ["Developer", "- React", "You build\npages."],
    isShortened: false,
  });
  expect(getJobText({ ...job, requirements: null, jobDescription: null })).toBeNull();
});

it("shortens only the job description, without splitting a character", () => {
  const other = { ...job, responsibilities: "r".repeat(5_000), requirements: "q".repeat(5_000) };
  // Both, because only one of them ends in the middle of an emoji.
  for (const start of ["", "a"]) {
    const { text, passages, isShortened } = getJobText({
      ...other,
      jobDescription: start + "😀".repeat(20_000),
    })!;
    expect(isShortened).toBe(true);
    expect(text.length).toBeLessThanOrEqual(MAX_AI_TEXT_LENGTH);
    expect(text.length).toBeGreaterThan(MAX_AI_TEXT_LENGTH - 2);
    expect(text.isWellFormed()).toBe(true);
    expect(passages.slice(1, 3)).toEqual([other.responsibilities, other.requirements]);
  }
});

it("asks for something else for each type of interview", () => {
  const prompts = PRACTICE_TYPES.map((type) => getPracticePrompt(type, "Text"));
  expect(new Set(prompts.map(({ instructions }) => instructions)).size).toBe(4);
});

it("keeps a quote only if the job has these words", () => {
  const read = (quote: unknown) =>
    readQuestions({ questions: items(4, { quote }) }, getJobText(job)!.passages)![0].quote;

  expect(read("you BUILD pages")).toBe("You build pages");
  for (const quote of ["ten years of Java", "Main requirements", "", null, 5]) {
    expect(read(quote)).toBeNull();
  }
});

it("tidies the questions, and leaves out unusable and repeated ones", () => {
  const questions = [
    { question: " Why\0\n us? ", answerTips: "Say  why.", quote: null },
    { question: "Why us?", answerTips: "Again", quote: null },
    { question: "", answerTips: "Tips", quote: null },
    { question: "No tips?", answerTips: null, quote: null },
    { question: "a".repeat(501), answerTips: "Tips", quote: null },
    "text",
    ...items(9),
  ];
  const read = readQuestions({ questions }, [])!;
  expect(read).toHaveLength(8);
  expect(read[0]).toEqual({ question: "Why us?", answerTips: "Say why.", quote: null });
  expect(read[1].question).toBe("Question 0?");
});

it("refuses an answer with the wrong shape or too few questions", () => {
  for (const answer of [null, [], {}, { questions: "8" }, { questions: items(3) }]) {
    expect(readQuestions(answer, [])).toBeNull();
  }
});
