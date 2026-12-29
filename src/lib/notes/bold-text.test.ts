import { describe, expect, it } from "vitest";
import { splitBoldText } from "./bold-text";

/** Shows bold parts in brackets. */
const show = (text: string) =>
  splitBoldText(text)
    .map((part) => (part.isBold ? `[${part.text}]` : part.text))
    .join("");

describe("splitBoldText", () => {
  it.each([
    ["**bold**", "[bold]"],
    ["a **b** and **c d**.", "a [b] and [c d]."],
    ["**one**\n**two**", "[one]\n[two]"],
    ["**жирний** текст", "[жирний] текст"],
    ["**a*b**", "[a*b]"],
    ["**<b>x</b>**", "[<b>x</b>]"],
  ])("makes the text between asterisks bold: %j", (text, expected) => {
    expect(show(text)).toBe(expected);
  });

  it.each([
    "plain",
    "*one*",
    "**open",
    "2 ** 3 ** 4",
    "** spaces **",
    "****",
    "**********",
    "**two\nlines**",
    "<strong>x</strong>",
  ])("leaves %j as typed", (text) => {
    expect(splitBoldText(text)).toEqual([{ text, isBold: false }]);
  });
});
