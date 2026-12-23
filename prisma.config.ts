import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Read directly rather than with Prisma's env() helper, which throws when
    // the variable is missing: generating the client needs no database.
    url: process.env.DATABASE_URL,
  },
});
