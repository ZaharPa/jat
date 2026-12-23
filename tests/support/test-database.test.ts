import { afterEach, describe, expect, it, vi } from "vitest";
import { getTestDatabaseUrl } from "./test-database";

describe("getTestDatabaseUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    "postgresql://jat:secret@localhost:5432/jat_test",
    "postgres://jat:secret@127.0.0.1:5433/jat_test",
    "postgresql://jat:secret@[::1]:5432/jat_test?schema=public",
  ])("accepts the local test database: %s", (url) => {
    expect(getTestDatabaseUrl(url)).toBe(url);
  });

  it.each([
    ["the development database", "postgresql://jat:secret@localhost:5432/jat_dev"],
    ["a similar name", "postgresql://jat:secret@localhost:5432/jat_test_2"],
    ["no database name", "postgresql://jat:secret@localhost:5432"],
    ["another computer", "postgresql://jat:secret@db.example.com:5432/jat_test"],
    [
      "a host parameter that overrides the local host",
      "postgresql://jat:secret@localhost:5432/jat_test?host=db.example.com",
    ],
    ["another protocol", "mysql://jat:secret@localhost:3306/jat_test"],
    ["an invalid URL", "jat_test"],
  ])("refuses %s without revealing the password", (_case, url) => {
    expect(() => getTestDatabaseUrl(url)).toThrow(/TEST_DATABASE_URL/);
    expect(() => getTestDatabaseUrl(url)).not.toThrow(/secret/);
  });

  it("refuses to fall back to DATABASE_URL", () => {
    vi.stubEnv("TEST_DATABASE_URL", undefined);
    vi.stubEnv("DATABASE_URL", "postgresql://jat:secret@localhost:5432/jat_test");

    expect(() => getTestDatabaseUrl()).toThrow("TEST_DATABASE_URL is not set");
  });
});
