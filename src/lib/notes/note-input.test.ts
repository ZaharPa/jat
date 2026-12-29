import { describe, expect, it } from "vitest";
import { MAX_NOTE_LENGTH, parseNote, parseNoteSort } from "./note-input";

describe("parseNote", () => {
  it("trims the ends and keeps everything else, including HTML", () => {
    expect(parseNote("  <b>Hi</b>\r\n\r\n  there\0 ")).toEqual({
      text: "<b>Hi</b>\n\n  there",
    });
  });

  it.each(["", " \r\n ", "\0"])("requires some text: %j", (text) => {
    expect(parseNote(text)).toEqual({ error: "Write something in the note." });
  });

  it("limits the length, counting a line break as one character", () => {
    const longest = "a\r\n".repeat(MAX_NOTE_LENGTH / 2 - 1) + "ab";

    expect(parseNote(longest).text).toHaveLength(MAX_NOTE_LENGTH);
    expect(parseNote(`${longest}c`).error).toBe(
      "Shorten the note to 10,000 characters.",
    );
  });
});

describe("parseNoteSort", () => {
  it.each([
    ["changed", "changed"],
    ["added", "added"],
    [undefined, "added"],
    ["toString", "added"],
    [["changed", "added"], "added"],
  ])("reads %j as %s", (value, expected) => {
    expect(parseNoteSort(value)).toBe(expected);
  });
});
