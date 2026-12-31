import { prisma } from "@/lib/prisma";

export const DAILY_LINK_LIMIT = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Counts a link that JAT is about to open for a user. Returns false if the user
 * has reached the limit for the last 24 hours. Without one, a user could make
 * JAT send many requests to other sites.
 */
export async function countOpenedLink(userId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    // One at a time for each user, so links sent together cannot pass the limit.
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;

    // Older ones no longer matter.
    await tx.openedLink.deleteMany({
      where: { userId, createdAt: { lte: new Date(Date.now() - DAY_MS) } },
    });
    if ((await tx.openedLink.count({ where: { userId } })) >= DAILY_LINK_LIMIT) {
      return false;
    }
    await tx.openedLink.create({ data: { userId } });
    return true;
  });
}
