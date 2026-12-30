import { expect, it } from "vitest";
import { getJobAnalysisPrompt, parseJobAnalysis } from "./prompt";

it("sends the job description as text, apart from the instructions", () => {
  const prompt = getJobAnalysisPrompt("Private text");
  expect(prompt.text).toBe("Private text");
  expect(prompt.instructions).not.toContain("Private text");
});

it("tidies an answer and drops empty requirements", () => {
  expect(
    parseJobAnalysis({
      summary: " Build\0 apps.\n",
      requirements: [" React ", " ", "SQL"],
    }),
  ).toEqual({ summary: "Build apps.", requirements: ["React", "SQL"] });
});

it("accepts a job without requirements and a text that is not a job", () => {
  expect(parseJobAnalysis({ summary: "A job.", requirements: [] })).toEqual({
    summary: "A job.",
    requirements: [],
  });
  expect(parseJobAnalysis({ summary: null, requirements: ["Ignored"] })).toEqual({
    summary: null,
    requirements: [],
  });
});

it("keeps the first 12 requirements", () => {
  const requirements = Array.from({ length: 20 }, (_, index) => `Skill ${index}`);
  expect(
    parseJobAnalysis({ summary: "A job.", requirements })?.requirements,
  ).toEqual(requirements.slice(0, 12));
});

it.each([
  ["no object", "A job."],
  ["null", null],
  ["no summary", { requirements: [] }],
  ["an empty summary", { summary: "  ", requirements: [] }],
  ["a summary that is too long", { summary: "a".repeat(2_001), requirements: [] }],
  ["no requirements", { summary: "A job." }],
  ["a requirement that is not text", { summary: "A job.", requirements: [1] }],
  [
    "a requirement that is too long",
    { summary: "A job.", requirements: ["a".repeat(501)] },
  ],
])("refuses %s", (_name, answer) => {
  expect(parseJobAnalysis(answer)).toBeNull();
});
