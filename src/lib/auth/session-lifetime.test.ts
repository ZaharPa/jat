import { describe, expect, it } from "vitest";
import { getExtendedExpiry, getSessionExpiry } from "./session-lifetime";

const now = new Date("2026-01-10T12:00:00Z");

describe("getSessionExpiry", () => {
  it("lasts 7 days with Remember me and 2 hours without", () => {
    expect(getSessionExpiry(true, now)).toEqual(new Date("2026-01-17T12:00:00Z"));
    expect(getSessionExpiry(false, now)).toEqual(new Date("2026-01-10T14:00:00Z"));
  });
});

describe("getExtendedExpiry", () => {
  it.each([
    [true, "2026-01-11T12:00:00Z", "2026-01-17T12:00:00Z"],
    [false, "2026-01-10T12:30:00Z", "2026-01-10T14:00:00Z"],
  ])("extends a used session (Remember me: %s)", (rememberMe, current, next) => {
    const session = { rememberMe, expiresAt: new Date(current) };
    expect(getExtendedExpiry(session, now)).toEqual(new Date(next));
  });

  it("waits a minute between extensions", () => {
    const expiresAt = new Date("2026-01-10T13:59:30Z");
    expect(getExtendedExpiry({ rememberMe: false, expiresAt }, now)).toBeNull();
  });

  it("never shortens a session", () => {
    const expiresAt = new Date("2026-01-15T12:00:00Z");
    expect(getExtendedExpiry({ rememberMe: false, expiresAt }, now)).toBeNull();
  });
});
