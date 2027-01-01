import { expect, it } from "vitest";
import { groupByLetter } from "./letters";

it("groups names by their first letter and keeps their order", () => {
  const people = ["Anna", "adam", "Євген", "1st Agency", "Ann"].map((name) => ({
    name,
  }));
  expect(
    groupByLetter(people).map(({ letter, people }) => [
      letter,
      ...people.map(({ name }) => name),
    ]),
  ).toEqual([
    ["A", "Anna", "adam", "Ann"],
    ["Є", "Євген"],
    ["#", "1st Agency"],
  ]);
});
