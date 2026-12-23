import "dotenv/config";

const TEST_DATABASE_NAME = "jat_test";
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Returns the URL of the test database and throws for any other database.
 * Tests may delete data, so they must never reach development or real data.
 */
export function getTestDatabaseUrl(
  value: string | undefined = process.env.TEST_DATABASE_URL,
): string {
  if (!value) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Copy its line from .env.example to .env.",
    );
  }

  // Error messages leave out the URL because it can contain a password.
  if (!URL.canParse(value)) {
    throw new Error("TEST_DATABASE_URL is not a valid URL.");
  }

  const url = new URL(value);

  if (!["postgresql:", "postgres:"].includes(url.protocol)) {
    throw new Error("TEST_DATABASE_URL must start with postgresql://.");
  }

  if (url.pathname !== `/${TEST_DATABASE_NAME}`) {
    throw new Error(
      `Tests only run against the "${TEST_DATABASE_NAME}" database. Check TEST_DATABASE_URL.`,
    );
  }

  // The PostgreSQL driver lets a "host" parameter override the host in the URL.
  if (!LOCAL_HOSTS.includes(url.hostname) || url.searchParams.has("host")) {
    throw new Error(
      "Tests only run against a database on this computer. Check TEST_DATABASE_URL.",
    );
  }

  return value;
}
