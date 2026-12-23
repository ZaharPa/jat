import { afterAll, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";

afterAll(async () => {
  await prisma.$disconnect();
});

it("connects the app's Prisma client to the test database", async () => {
  const rows = await prisma.$queryRaw<{ name: string }[]>`
    SELECT current_database()::text AS name
  `;

  expect(rows).toEqual([{ name: "jat_test" }]);
});
