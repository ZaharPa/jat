import { parseWebAddress } from "@/lib/validation/web-address";

export type CompanyInput = {
  name: string;
  website?: string | null;
  location?: string | null;
  notes?: string | null;
};

/** The company form's fields as the user typed them. */
export type CompanyFormValues = {
  name: string;
  website: string;
  location: string;
  notes: string;
};

export const MAX_LENGTHS = {
  name: 200,
  website: 2_000,
  location: 200,
  notes: 10_000,
} as const satisfies Record<keyof CompanyFormValues, number>;

type ParsedCompany =
  | { input: CompanyInput; error?: undefined }
  | { input?: undefined; error: string };

/** Checks and tidies a submitted form. Optional fields left empty become null. */
export function parseCompany(values: CompanyFormValues): ParsedCompany {
  const name = values.name.trim();
  const location = values.location.trim();
  // Browsers submit line breaks as two characters but count them as one.
  const notes = values.notes.replaceAll("\r\n", "\n").trim();
  if (!name) return { error: "Enter the company's name." };

  const website = values.website.trim();
  const url = website ? parseWebAddress(website) : null;
  if (website && !url) {
    return { error: "Enter a website address such as acme.com." };
  }

  const input = {
    name,
    website: url,
    location: location || null,
    notes: notes || null,
  };
  for (const field of Object.keys(MAX_LENGTHS) as (keyof CompanyFormValues)[]) {
    if ((input[field]?.length ?? 0) > MAX_LENGTHS[field]) {
      const max = MAX_LENGTHS[field].toLocaleString("en");
      return { error: `Shorten the ${field} to ${max} characters.` };
    }
  }

  return { input };
}

/** Whether two company names match, ignoring case and extra spaces. */
export function isSameName(a: string, b: string): boolean {
  return normalizeName(a) === normalizeName(b);
}

function normalizeName(name: string): string {
  // NFC makes an accented letter equal to the same letter typed as two characters.
  return name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}
