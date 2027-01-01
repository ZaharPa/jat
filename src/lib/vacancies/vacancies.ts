import { askAi, isAiEnabled, MAX_AI_TEXT_LENGTH } from "@/lib/ai/ai";
import { MAX_LENGTHS } from "@/lib/applications/application-input";
import { findMatchingCompany } from "@/lib/companies/companies";
import { parseWebAddress } from "@/lib/validation/web-address";
import { openPage } from "@/lib/web-page/open-page";
import { readPageText } from "@/lib/web-page/page-text";
import { readJobPosting } from "./job-posting";
import { countOpenedLink } from "./link-limit";
import { getVacancyPrompt } from "./prompt";
import { readSuggestions, type Suggestions } from "./suggestions";

export type VacancyResult =
  | {
      suggestions: Suggestions;
      /** The user's company with the suggested name, if there is one. */
      company?: { id: string; name: string };
      error?: undefined;
    }
  | {
      suggestions?: undefined;
      /** A message to show to the user. */
      error: string;
      /** What the user can correct. */
      field: "link" | "text";
      /** The complete link, if it is a valid one. */
      link?: string;
    };

/** A vacancy's text and what its page says in a form that needs no AI. */
type Vacancy = { text: string; known: Suggestions };

// Less than this is not a vacancy, but a page that needs a browser or a sign-in.
const MIN_PAGE_TEXT_LENGTH = 200;

/**
 * Finds values for a new application in a vacancy: in its text, or on the page
 * behind the link if there is no text. Saves nothing: the user checks the values
 * in the form and saves it like any other.
 */
export async function readVacancy(
  userId: string,
  submitted: { text: string; link: string },
): Promise<VacancyResult> {
  const submittedLink = submitted.link.trim();
  const link = submittedLink ? parseWebAddress(submittedLink) : null;
  if (submittedLink && (!link || link.length > MAX_LENGTHS.jobUrl)) {
    return { field: "link", error: "Enter a web address such as acme.com/jobs/1." };
  }

  const fail = (error: string): VacancyResult => ({
    field: "text",
    error,
    link: link ?? undefined,
  });
  let vacancy: Vacancy = { text: clean(submitted.text), known: {} };
  if (!vacancy.text) {
    if (!link) return fail("Give a link to the vacancy or paste its text first.");
    const opened = await openVacancy(userId, link);
    if (typeof opened === "string") return fail(opened);
    vacancy = opened;
  }

  const { text, known } = vacancy;
  const { answer, error } = await askAi(userId, getVacancyPrompt(text), (reply) =>
    readSuggestions(reply, text),
  );
  if (!answer) return fail(error);

  const found = combine(known, answer);
  if (Object.keys(found).length === 0) {
    return fail(
      submitted.text.trim()
        ? "The AI found no details of a job in this text."
        : "The AI found no details of a job on this page. Paste the text of the vacancy instead.",
    );
  }

  const name = found.newCompanyName?.value;
  const match = name ? await findMatchingCompany(userId, name) : null;
  return {
    suggestions: {
      ...found,
      // The original, because AI could change its meaning.
      jobDescription: { value: text, source: "vacancy" },
      ...(link && { jobUrl: { value: link, source: "user" } }),
    },
    company: match ? { id: match.id, name: match.name } : undefined,
  };
}

function clean(text: string): string {
  return (
    text
      .replaceAll("\r\n", "\n")
      // PostgreSQL fails on this character.
      .replaceAll("\0", "")
      .normalize("NFC")
      .trim()
  );
}

/** Reads the vacancy behind a link, or returns a message to show to the user. */
async function openVacancy(
  userId: string,
  link: string,
): Promise<Vacancy | string> {
  if (!isAiEnabled()) return "AI features are switched off.";
  const counted = await countOpenedLink(userId);
  if (counted !== "counted") {
    return `JAT has opened ${counted} links for you in the last 24 hours. Paste the text of the vacancy instead.`;
  }

  const html = await openPage(link);
  const page = html === null ? null : readPageText(html);
  const posting = page && readJobPosting(page.structuredData);
  // The description has none of the page's other text, so it comes first.
  const text = [
    clean(posting?.description ?? ""),
    page ? clean(`${page.title}\n\n${page.text}`) : "",
  ].find(({ length }) => length >= MIN_PAGE_TEXT_LENGTH);
  if (!text) {
    // The same for every reason: the difference could tell about JAT's network.
    return "JAT could not read this page. Some sites block apps or ask for a sign-in. Paste the text of the vacancy instead.";
  }
  if (text.length > MAX_AI_TEXT_LENGTH) {
    return "This page is too long for the AI service. Paste only the text of the vacancy instead.";
  }
  return { text, known: posting?.suggestions ?? {} };
}

/** What the page states itself comes before what AI found. */
function combine(known: Suggestions, answer: Suggestions): Suggestions {
  const found = { ...answer };
  if (known.salaryMin || known.salaryMax) {
    // A salary from two sources would be wrong.
    delete found.salaryMin;
    delete found.salaryMax;
    delete found.salaryCurrency;
    delete found.salaryPeriod;
  }
  return { ...found, ...known };
}
