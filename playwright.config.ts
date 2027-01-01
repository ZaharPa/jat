import { defineConfig, devices } from "@playwright/test";
import { TEST_EMAIL_SETTINGS } from "./tests/support/mailpit";
import { getTestDatabaseUrl } from "./tests/support/test-database";

// Not 3000, so tests never use a development server that is already running.
const port = 3100;
const baseURL = `http://localhost:${port}`;

// The same build with emails off, for auth-without-emails.spec.ts.
const noEmailsPort = 3101;
const noEmailsURL = `http://localhost:${noEmailsPort}`;

const env = {
  DATABASE_URL: getTestDatabaseUrl(),
  ...TEST_EMAIL_SETTINGS,
  // Switches AI on, but fake-groq.mjs answers instead of the real service.
  GROQ_API_KEY: "not_a_real_key",
  NODE_OPTIONS: "--import ./tests/support/fake-groq.mjs",
};

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Playwright starts the second server once the first one answers.
  webServer: [
    {
      // Test the production build, with the test database's tables up to date.
      command: `npx prisma migrate deploy && npm run build && npm start -- --port ${port}`,
      env: { ...env, BETTER_AUTH_URL: baseURL, ACCOUNT_EMAILS: "on" },
      url: baseURL,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: `npm start -- --port ${noEmailsPort}`,
      env: { ...env, BETTER_AUTH_URL: noEmailsURL, ACCOUNT_EMAILS: "off" },
      url: noEmailsURL,
      reuseExistingServer: false,
    },
  ],
});
