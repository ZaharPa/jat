// Text between ** pairs on one line, as in Markdown. Spaces just inside the
// asterisks keep them as typed, so "2 ** 3 ** 4" does not change.
const BOLD = /\*\*(?=[^\s*])(.+?)(?<=[^\s*])\*\*/;

/** Splits a note into plain and bold parts, leaving out the asterisks. */
export function splitBoldText(
  text: string,
): { text: string; isBold: boolean }[] {
  // Splitting by a pattern with a group puts each match at an odd position.
  return text
    .split(BOLD)
    .map((part, index) => ({ text: part, isBold: index % 2 === 1 }))
    .filter((part) => part.text !== "");
}
