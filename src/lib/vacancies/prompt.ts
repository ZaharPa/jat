import type { AiPrompt } from "@/lib/ai/provider";
import {
  EMPLOYMENT_TYPE_LABELS,
  SALARY_PERIOD_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "@/lib/applications/options";

const INSTRUCTIONS = `You extract facts from a job vacancy for a form. Use only what the text says. Never guess, calculate or add anything. Use null, or an empty list, for whatever the text does not state.

Every quote is a short passage copied from the text character for character, in its own language, that proves the value.

- jobTitle, company, location: copied from the text exactly as written, not translated or completed. company is the employer, not a recruitment agency or job site. location is the place of work, such as a city.
- workArrangement: ON_SITE, HYBRID or REMOTE, only if the text says where people work. A city alone does not mean ON_SITE.
- employmentType: only if the text states it.
- salary: the pay offered. min and max are plain numbers, such as 50000 for "50k". Use only min for "from", only max for "up to", and the same number in both for a single amount.
- salaryCurrency: an ISO 4217 code, only if the quote names the currency. "$" alone is not enough, because many countries use it.
- salaryPeriod: only if the text says what period the salary is for.
- responsibilities: up to 6 main things the person will do.
- requirements: up to 6 main skills, experience or qualifications asked for. Start an optional one with "Nice to have:", in the language of the text.
For the last two, each text is a few words in the main language of the vacancy, with a quote of at most 12 words.`;

const nullable = (type: string) => ({ type: [type, "null"] });
const object = (properties: Record<string, object>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
/** One of the form's choices, and the words it is based on. */
const choice = (labels: Record<string, string>) =>
  object({
    value: { ...nullable("string"), enum: [...Object.keys(labels), null] },
    quote: nullable("string"),
  });
const list = {
  type: "array",
  items: object({ text: { type: "string" }, quote: { type: "string" } }),
};

const SCHEMA = object({
  jobTitle: nullable("string"),
  company: nullable("string"),
  location: nullable("string"),
  workArrangement: choice(WORK_ARRANGEMENT_LABELS),
  employmentType: choice(EMPLOYMENT_TYPE_LABELS),
  salary: object({
    min: nullable("number"),
    max: nullable("number"),
    quote: nullable("string"),
  }),
  salaryCurrency: object({
    value: nullable("string"),
    quote: nullable("string"),
  }),
  salaryPeriod: choice(SALARY_PERIOD_LABELS),
  responsibilities: list,
  requirements: list,
});

/** Only the vacancy is sent: nothing about the user or their records. */
export function getVacancyPrompt(vacancy: string): AiPrompt {
  return {
    instructions: INSTRUCTIONS,
    text: vacancy,
    answer: { name: "vacancy", schema: SCHEMA },
  };
}
