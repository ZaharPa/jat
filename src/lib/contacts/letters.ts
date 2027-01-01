/**
 * Groups names by their first letter, in the order the letters first appear.
 * Names that start with something else share the # group.
 */
export function groupByLetter<T extends { name: string }>(
  people: T[],
): { letter: string; people: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const person of people) {
    const first =
      person.name
        .trim()
        .match(/^\p{L}/u)?.[0]
        .toUpperCase() ?? "#";
    const group = groups.get(first);
    if (group) group.push(person);
    else groups.set(first, [person]);
  }
  return [...groups].map(([letter, people]) => ({ letter, people }));
}
