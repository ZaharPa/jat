import { describe, expect, it } from "vitest";
import { getRegisterError, getSignInError } from "./form-errors";

describe("getSignInError", () => {
  it("gives the same message whatever part of the sign-in was wrong", () => {
    const messages = [
      { status: 401, code: "INVALID_EMAIL_OR_PASSWORD" },
      { status: 400, code: "INVALID_EMAIL" },
      { status: 400, code: "PASSWORD_TOO_LONG" },
    ].map(getSignInError);

    expect(new Set(messages)).toEqual(
      new Set(["The email or password is incorrect."]),
    );
  });

  it("does not blame the password for a rate limit or a server failure", () => {
    expect(getSignInError({ status: 429 })).toMatch(/too many attempts/i);
    expect(getSignInError({ status: 500 })).toMatch(/something went wrong/i);
  });
});

describe("getRegisterError", () => {
  it.each([
    ["INVALID_EMAIL", /valid email/],
    ["PASSWORD_TOO_SHORT", /at least 8/],
    ["PASSWORD_TOO_LONG", /at most 128/],
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", /already exists/],
    ["SOMETHING_NEW", /something went wrong/i],
  ])("explains %s", (code, message) => {
    expect(getRegisterError({ status: 422, code })).toMatch(message);
  });

  it("explains a rate limit", () => {
    expect(getRegisterError({ status: 429 })).toMatch(/too many attempts/i);
  });
});
