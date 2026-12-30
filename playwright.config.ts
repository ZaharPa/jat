import { defineConfig, devices } from "@playwright/test";
import { TEST_EMAIL_SETTINGS } from "./tests/support/mailpit";
import { getTestDatabaseUrl } from "./tests/support/test-database";

// Not 3000, so tests never use a development server that is already running.
const port = 3100;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Test the production build, with the test database's tables up to date.
    command: `npx prisma migrate deploy && npm run build && npm start -- --port ${port}`,
    env: {
      DATABASE_URL: getTestDatabaseUrl(),
      BETTER_AUTH_URL: baseURL,
      ...TEST_EMAIL_SETTINGS,
      // Switches AI on, but fake-groq.mjs answers instead of the real service.
      GROQ_API_KEY: "not_a_real_key",
      NODE_OPTIONS: "--import ./tests/support/fake-groq.mjs",
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
