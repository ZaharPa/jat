import { expect, it } from "vitest";
import { findQuote } from "./find-quote";

const text = "We’re hiring a C++ Developer (m/f/d)\nin Kyiv – “fully remote”.";

it.each([
  ["c++ developer (M/F/D) in Kyiv", "C++ Developer (m/f/d)\nin Kyiv"],
  ["We're  hiring", "We’re hiring"],
  ['Kyiv - "fully\u202fremote"', "Kyiv – “fully remote”"],
  [" Kyiv ", "Kyiv"],
])("finds %j as the text spells it", (quote, found) => {
  expect(findQuote(text, quote)).toBe(found);
});

it.each(["Lviv", "Dev", "yiv", "", " ", "–", ".*", "hiring in Kyiv"])(
  "does not find %j",
  (quote) => {
    expect(findQuote(text, quote)).toBeNull();
  },
);

it("finds words in other alphabets", () => {
  expect(findQuote("Офіс у Києві, гібридно", "офіс у києві")).toBe("Офіс у Києві");
  expect(findQuote("Офіс у Києві", "Киє")).toBeNull();
});
