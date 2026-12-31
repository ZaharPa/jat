// Characters that AI often swaps for each other when it copies text.
const LOOK_ALIKES = [
  "[\\s\\u200b]+",
  "[-\\u2010-\\u2015\\u2212]",
  "['`\\u2018\\u2019\\u02bc]",
  '["\\u201c-\\u201f\\u00ab\\u00bb]',
].map((pattern) => ({ pattern, matches: new RegExp(`^${pattern}$`, "u") }));

function toPattern(part: string): string {
  const alike = LOOK_ALIKES.find(({ matches }) => matches.test(part));
  return alike?.pattern ?? part.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
}

/**
 * Finds a quote in a text and returns it as the text spells it, or null. Only
 * whole words match. Ignores case, line breaks and the look of dashes and
 * quotation marks. Both must be in NFC form.
 */
export function findQuote(text: string, quote: string): string | null {
  const parts = quote.trim().match(/[\s\u200b]+|[^\s\u200b]/gu) ?? [];
  const isWord = (part = "") => /[\p{L}\p{N}]/u.test(part);
  if (!parts.some(isWord)) return null;

  const start = isWord(parts[0]) ? "(?<![\\p{L}\\p{N}])" : "";
  const end = isWord(parts.at(-1)) ? "(?![\\p{L}\\p{N}])" : "";
  const pattern = start + parts.map(toPattern).join("") + end;
  return new RegExp(pattern, "iu").exec(text)?.[0] ?? null;
}
