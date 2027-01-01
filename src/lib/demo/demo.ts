import { randomUUID } from "node:crypto";
import { importWorkspace } from "@/lib/import/import-workspace";
import { readFile } from "@/lib/import/read-file";
import { prisma } from "@/lib/prisma";
import { getDemoExpiry } from "./demo-user";
import { getSampleData } from "./sample-data";

/** More would let someone fill the free database by starting demos. */
export const MAX_DEMOS = 100;

/**
 * Creates a user with their own copy of the sample data, and returns their ID.
 * Returns null if too many demos are in use. Also deletes the expired ones:
 * JAT has no background jobs, and only a new demo needs their space.
 */
export async function createDemo(now = new Date()): Promise<string | null> {
  await prisma.user.deleteMany({ where: { demoExpiresAt: { lte: now } } });
  const count = await prisma.user.count({
    where: { demoExpiresAt: { not: null } },
  });
  if (count >= MAX_DEMOS) return null;

  // Passes the same checks as a file that a user loads.
  const { data, error } = readFile(JSON.stringify(getSampleData(now)), now);
  if (!data) throw new Error(`The sample data is not valid. ${error}`);

  const { id } = await prisma.user.create({
    data: {
      name: "Demo visitor",
      // Nobody can own an address that ends in .invalid. Without a password,
      // nobody can sign in with it either.
      email: `demo-${randomUUID()}@jat.invalid`,
      emailVerified: true,
      demoExpiresAt: getDemoExpiry(now),
    },
  });
  try {
    await importWorkspace(id, data);
  } catch (error) {
    await prisma.user.delete({ where: { id } });
    throw error;
  }
  return id;
}
