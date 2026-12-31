import { Client } from "pg";
import { getTestDatabaseUrl } from "./test-database";

/** Test runs on one day would otherwise reach the limit for all users together. */
export async function forgetAiRequests() {
  const client = new Client({ connectionString: getTestDatabaseUrl() });
  await client.connect();
  try {
    await client.query('DELETE FROM "AiRequest"');
  } finally {
    await client.end();
  }
}
