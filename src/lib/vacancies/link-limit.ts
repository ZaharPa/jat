import { DEMO_DAILY_LIMIT, isDemoUser } from "@/lib/demo/demo-user";
import { prisma } from "@/lib/prisma";

export const DAILY_LINK_LIMIT = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Counts a link that JAT is about to open for a user. Returns "counted", or the
 * limit for the last 24 hours if the user has reached it. Without one, a user
 * could make JAT send many requests to other sites.
 */
export async function countOpenedLink(userId: string): Promise<"counted" | number> {
  return prisma.$transaction(async (tx) => {
    // One at a time for each user, so links sent together cannot pass the limit.
    const [user] = await tx.$queryRaw<{ demoExpiresAt: Date | null }[]>`
      SELECT "demoExpiresAt" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
    const limit = user && isDemoUser(user) ? DEMO_DAILY_LIMIT : DAILY_LINK_LIMIT;

    // Older ones no longer matter.
    await tx.openedLink.deleteMany({
      where: { userId, createdAt: { lte: new Date(Date.now() - DAY_MS) } },
    });
    if ((await tx.openedLink.count({ where: { userId } })) >= limit) return limit;
    await tx.openedLink.create({ data: { userId } });
    return "counted";
  });
}
