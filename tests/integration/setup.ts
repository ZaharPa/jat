import { vi } from "vitest";
import { TEST_EMAIL_SETTINGS } from "../support/mailpit";
import { getTestDatabaseUrl } from "../support/test-database";

// Runs before each test file is loaded, so the app's Prisma client connects to
// the test database.
process.env.DATABASE_URL = getTestDatabaseUrl();

// Fixed values, so results do not depend on local settings.
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.BETTER_AUTH_SECRET = "integration_tests_only_not_a_real_secret";
// Tests never call the real AI service, even if .env has a key.
process.env.GROQ_API_KEY = "";
Object.assign(process.env, TEST_EMAIL_SETTINGS, { ACCOUNT_EMAILS: "on" });

// after() works only while Next.js handles a request. Tests call the code
// directly, and the task it is given has already started.
vi.mock("next/server", () => ({ after: () => {} }));
