import { describe, expect, it } from "vitest";
import { getAccountError, getDeleteAccountError, getSignInError } from "./form-errors";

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

  it("asks for confirmation when the email is not confirmed", () => {
    expect(
      getSignInError({ status: 403, code: "EMAIL_NOT_VERIFIED" }),
    ).toMatch(/confirm your email/i);
  });
});

describe("getAccountError", () => {
  it.each([
    ["INVALID_EMAIL", /valid email/],
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", /already has an account/],
    ["PASSWORD_TOO_SHORT", /at least 8/],
    ["PASSWORD_TOO_LONG", /at most 128/],
    ["INVALID_TOKEN", /expired or was already used/],
    ["SOMETHING_NEW", /something went wrong/i],
  ])("explains %s", (code, message) => {
    expect(getAccountError({ status: 422, code })).toMatch(message);
  });

  it("explains a rate limit", () => {
    expect(getAccountError({ status: 429 })).toMatch(/too many attempts/i);
  });
});

describe("getDeleteAccountError", () => {
  it.each([
    [400, "INVALID_PASSWORD", /password is incorrect/],
    [400, "PASSWORD_TOO_LONG", /password is incorrect/],
    [429, undefined, /too many attempts/i],
    [500, undefined, /something went wrong/i],
  ])("explains %s %s", (status, code, message) => {
    expect(getDeleteAccountError({ status, code })).toMatch(message);
  });
});
