import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;

  // Without this check, the driver would silently try its own defaults.
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  }

  const pool = new Pool({ connectionString });
  // Closes idle connections before Vercel pauses the app. Does nothing elsewhere.
  attachDatabasePool(pool);

  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// Hot reloading re-runs this module; reuse one client so that connections do
// not pile up during development.
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
