import { describe, expect, it } from "vitest";
import { isSameName, MAX_LENGTHS, parseCompany } from "./company-input";

const parse = (values: Partial<Parameters<typeof parseCompany>[0]>) =>
  parseCompany({ name: "Acme", website: "", location: "", notes: "", ...values });

describe("parseCompany", () => {
  it("trims text and turns empty optional fields into null", () => {
    expect(parse({ name: "  Acme ", location: " Kyiv ", notes: " " })).toEqual({
      input: { name: "Acme", website: null, location: "Kyiv", notes: null },
    });
  });

  it.each(["", "   "])("requires a name: %j", (name) => {
    expect(parse({ name }).error).toContain("name");
  });

  it.each([
    ["acme.com", "https://acme.com/"],
    ["http://acme.com/jobs?id=1", "http://acme.com/jobs?id=1"],
    ["acme.com:8080/jobs", "https://acme.com:8080/jobs"],
  ])("accepts the website %s", (website, expected) => {
    expect(parse({ website }).input?.website).toBe(expected);
  });

  it.each([
    "javascript:alert(1)",
    "javascript://acme.com/%0Aalert(1)",
    "ftp://acme.com",
    "mailto:jobs@acme.com",
    "acme",
    "not a website.",
  ])("refuses the website %s", (website) => {
    expect(parse({ website })).toEqual({
      error: "Enter a website address such as acme.com.",
    });
  });

  it("limits the length, counting a line break as one character", () => {
    const longest = "a\r\n".repeat(MAX_LENGTHS.notes / 2 - 1) + "ab";

    expect(parse({ notes: longest }).input?.notes).toHaveLength(
      MAX_LENGTHS.notes,
    );
    expect(parse({ notes: `${longest}c` }).error).toBe(
      "Shorten the notes to 10,000 characters.",
    );
    expect(parse({ name: "a".repeat(201) }).error).toBe(
      "Shorten the name to 200 characters.",
    );
  });
});

describe("isSameName", () => {
  it.each([
    ["Acme", " acme "],
    ["Acme  Labs", "ACME Labs"],
    ["Приклад", "приклад"],
    ["Caf\u00e9", "Cafe\u0301"],
  ])("matches %j and %j", (a, b) => {
    expect(isSameName(a, b)).toBe(true);
  });

  it.each([
    ["Acme", "Acme Labs"],
    ["Acme Labs", "AcmeLabs"],
  ])("does not match %j and %j", (a, b) => {
    expect(isSameName(a, b)).toBe(false);
  });
});
