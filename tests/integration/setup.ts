import { getTestDatabaseUrl } from "../support/test-database";

// Runs before each test file is loaded, so the app's Prisma client connects to
// the test database.
process.env.DATABASE_URL = getTestDatabaseUrl();
