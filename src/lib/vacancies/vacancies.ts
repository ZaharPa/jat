import { askAi } from "@/lib/ai/ai";
import { findMatchingCompany } from "@/lib/companies/companies";
import { getVacancyPrompt } from "./prompt";
import { readSuggestions, type Suggestions } from "./suggestions";

export type VacancyResult =
  | {
      suggestions: Suggestions;
      /** The user's company with the suggested name, if there is one. */
      company?: { id: string; name: string };
      error?: undefined;
    }
  /** `error` is a message to show to the user. */
  | { suggestions?: undefined; error: string };

/**
 * Has AI find values for a new application in a vacancy's text. Saves nothing:
 * the user checks the values in the form and saves it like any other.
 */
export async function readVacancy(
  userId: string,
  submitted: string,
): Promise<VacancyResult> {
  const text = submitted
    .replaceAll("\r\n", "\n")
    // PostgreSQL fails on this character.
    .replaceAll("\0", "")
    .normalize("NFC")
    .trim();
  if (!text) return { error: "Paste the text of the vacancy first." };

  const { answer, error } = await askAi(userId, getVacancyPrompt(text), (reply) =>
    readSuggestions(reply, text),
  );
  if (!answer) return { error };
  if (Object.keys(answer).length === 0) {
    return { error: "The AI found no details of a job in this text." };
  }

  const name = answer.newCompanyName?.value;
  const match = name ? await findMatchingCompany(userId, name) : null;
  return {
    suggestions: {
      ...answer,
      // The original, because AI could change its meaning.
      jobDescription: { value: text, source: "vacancy" },
    },
    company: match ? { id: match.id, name: match.name } : undefined,
  };
}
