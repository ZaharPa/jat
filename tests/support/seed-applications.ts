import { Client } from "pg";
import { getTestDatabaseUrl } from "./test-database";

/** Adds many applications at once, which would take too long in the browser. */
export async function seedApplications(email: string, count: number) {
  const client = new Client({ connectionString: getTestDatabaseUrl() });
  await client.connect();
  try {
    await client.query(
      `WITH company AS (
         INSERT INTO "Company" (id, "userId", name, "updatedAt")
         SELECT gen_random_uuid(), id, 'Globex', now() FROM "User" WHERE email = $1
         RETURNING id, "userId"
       )
       INSERT INTO "Application" (id, "userId", "companyId", "jobTitle", "updatedAt")
       SELECT gen_random_uuid(), "userId", id, 'Seeded ' || lpad(n::text, 3, '0'), now()
       FROM company, generate_series(1, $2::int) AS n`,
      [email, count],
    );
  } finally {
    await client.end();
  }
}
