import { parseWebAddress } from "@/lib/validation/web-address";

export type ContactInput = {
  name: string;
  /** One of the user's companies. */
  companyId?: string | null;
  jobTitle?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedinUrl?: string | null;
  notes?: string | null;
};

/** The names of the form's fields. */
export const CONTACT_FIELDS = [
  "name",
  "companyId",
  "jobTitle",
  "email",
  "phone",
  "linkedinUrl",
  "notes",
] as const;

export type ContactField = (typeof CONTACT_FIELDS)[number];

/** The form's fields as the user typed them. */
export type ContactFormValues = Record<ContactField, string>;

export const MAX_LENGTHS = {
  name: 200,
  jobTitle: 200,
  // The longest address that email allows.
  email: 254,
  phone: 50,
  linkedinUrl: 2_000,
  notes: 10_000,
} as const satisfies Partial<Record<ContactField, number>>;

export type ContactFieldError = { field: ContactField; message: string };

type ParsedContact =
  | { input: ContactInput; error?: undefined }
  | { input?: undefined; error: ContactFieldError };

/** Checks and tidies a submitted form. Optional fields left empty become null. */
export function parseContact(submitted: ContactFormValues): ParsedContact {
  const values = { ...submitted };
  for (const field of CONTACT_FIELDS) {
    values[field] = tidyText(values[field]);
  }
  const fail = (field: ContactField, message: string) => ({
    error: { field, message },
  });

  if (!values.name) return fail("name", "Enter the contact's name.");

  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    return fail("email", "Enter an email address such as olena@acme.com.");
  }
  if (values.phone && !isPhoneNumber(values.phone)) {
    return fail(
      "phone",
      "Enter a phone number such as +380 44 123 45 67, with 5 to 15 digits.",
    );
  }
  if (values.linkedinUrl) {
    const url = parseWebAddress(values.linkedinUrl);
    if (!url) {
      return fail(
        "linkedinUrl",
        "Enter a web address such as linkedin.com/in/olena.",
      );
    }
    values.linkedinUrl = url;
  }

  // Last, because completing a web address can lengthen it.
  for (const field of Object.keys(MAX_LENGTHS) as (keyof typeof MAX_LENGTHS)[]) {
    if (values[field].length > MAX_LENGTHS[field]) {
      return fail(field, getLengthMessage(MAX_LENGTHS[field]));
    }
  }

  return {
    input: {
      name: values.name,
      companyId: values.companyId || null,
      jobTitle: values.jobTitle || null,
      email: values.email || null,
      phone: values.phone || null,
      linkedinUrl: values.linkedinUrl || null,
      notes: values.notes || null,
    },
  };
}

export const MAX_ROLE_LENGTH = 200;

type ParsedRole =
  | { role: string | null; error?: undefined }
  | { role?: undefined; error: string };

/** Checks and tidies a contact's role in an application. Empty becomes null. */
export function parseRole(submitted: string): ParsedRole {
  const role = tidyText(submitted);
  return role.length > MAX_ROLE_LENGTH
    ? { error: getLengthMessage(MAX_ROLE_LENGTH) }
    : { role: role || null };
}

/** Whether two email addresses match, ignoring case. */
export function isSameEmail(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * Accepts the usual ways to write a number, with an optional extension such as
 * "ext. 12". Countries differ too much to check more than the count of digits.
 */
function isPhoneNumber(value: string): boolean {
  const match = /^(\+?[\d ()./-]+?)(?: ?(?:ext\.?|x|#) ?\d{1,6})?$/i.exec(value);
  const digits = match?.[1].replace(/\D/g, "").length ?? 0;
  // 15 is the most that an international number can have.
  return digits >= 5 && digits <= 15;
}

function tidyText(value: string): string {
  return (
    value
      // Browsers submit line breaks as two characters but count them as one.
      .replaceAll("\r\n", "\n")
      // PostgreSQL fails on this character.
      .replaceAll("\0", "")
      .trim()
  );
}

function getLengthMessage(max: number): string {
  return `Shorten this to ${max.toLocaleString("en")} characters.`;
}
