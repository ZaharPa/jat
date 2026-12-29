import { describe, expect, it } from "vitest";
import {
  isSameEmail,
  MAX_LENGTHS,
  MAX_ROLE_LENGTH,
  parseContact,
  parseRole,
  type ContactFormValues,
} from "./contact-input";

const parse = (values: Partial<ContactFormValues>) =>
  parseContact({
    name: "Olena",
    companyId: "",
    jobTitle: "",
    email: "",
    phone: "",
    linkedinUrl: "",
    notes: "",
    ...values,
  });

describe("parseContact", () => {
  it("needs only a name, and turns empty optional fields into null", () => {
    expect(parse({ name: "  Olena ", phone: " ", notes: "a\r\nb\0" })).toEqual({
      input: {
        name: "Olena",
        companyId: null,
        jobTitle: null,
        email: null,
        phone: null,
        linkedinUrl: null,
        notes: "a\nb",
      },
    });
    expect(parse({ name: "  " }).error?.field).toBe("name");
  });

  it.each(["olena@acme.com", " Olena.K+jobs@mail.acme.co.uk "])(
    "accepts the email %j as typed",
    (email) => {
      expect(parse({ email }).input?.email).toBe(email.trim());
    },
  );

  it.each(["olena", "olena@acme", "@acme.com", "a b@acme.com", "a@b@acme.com"])(
    "refuses the email %j",
    (email) => {
      expect(parse({ email }).error?.field).toBe("email");
    },
  );

  it.each([
    "+380 44 123 45 67",
    "(020) 7946-0958",
    "044.123.45.67",
    "030/123456",
    "12345",
    "+1 555 010 0199 ext. 12",
    "555-010-0199x12",
  ])("accepts the phone number %j as typed", (phone) => {
    expect(parse({ phone }).input?.phone).toBe(phone);
  });

  it.each([
    "call me",
    "1234",
    "1234567890123456",
    "+",
    "44+1234567",
    "+380 44 123 45 67 Olena",
    "1234 ext. 5678",
    "<b>1234567</b>",
  ])("refuses the phone number %j", (phone) => {
    expect(parse({ phone }).error?.field).toBe("phone");
  });

  it("completes a LinkedIn address and refuses unsafe ones", () => {
    expect(parse({ linkedinUrl: "linkedin.com/in/olena" }).input).toMatchObject({
      linkedinUrl: "https://linkedin.com/in/olena",
    });
    for (const linkedinUrl of ["javascript:alert(1)", "olena"]) {
      expect(parse({ linkedinUrl }).error?.field).toBe("linkedinUrl");
    }
  });

  it("limits the length", () => {
    const longest = "a".repeat(MAX_LENGTHS.jobTitle);
    expect(parse({ jobTitle: longest }).input?.jobTitle).toBe(longest);
    expect(parse({ jobTitle: `${longest}a` }).error).toEqual({
      field: "jobTitle",
      message: "Shorten this to 200 characters.",
    });
    // Completing the address makes it too long.
    const linkedinUrl = `a.com/${"a".repeat(MAX_LENGTHS.linkedinUrl - 6)}`;
    expect(parse({ linkedinUrl }).error?.field).toBe("linkedinUrl");
  });
});

it("parses a role, which is optional", () => {
  expect(parseRole(" Recruiter ")).toEqual({ role: "Recruiter" });
  expect(parseRole("  ")).toEqual({ role: null });
  expect(parseRole("a".repeat(MAX_ROLE_LENGTH + 1)).error).toContain("Shorten");
});

it("matches emails ignoring case", () => {
  expect(isSameEmail("Olena@Acme.com", " olena@acme.com")).toBe(true);
  expect(isSameEmail("olena@acme.com", "olena@acme.co")).toBe(false);
});
