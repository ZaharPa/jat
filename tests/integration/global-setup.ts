import { execFileSync } from "node:child_process";
import { getTestDatabaseUrl } from "../support/test-database";

/** Brings the test database's tables up to date before the tests start. */
export default function setup() {
  // Runs Prisma's script with Node.js directly, which works on Windows too.
  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    {
      env: { ...process.env, DATABASE_URL: getTestDatabaseUrl() },
      stdio: "inherit",
    },
  );
}
