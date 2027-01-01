import { DEMO_DAILY_LIMIT } from "@/lib/demo/demo-user";
import { prisma } from "@/lib/prisma";

export const USER_DAILY_LIMIT = 30;

// Groq's free plan allows 100 requests a day for all of JAT's users together.
export const TOTAL_DAILY_LIMIT = 100;

// For all demos together, so that they leave requests for the other users.
export const ALL_DEMOS_DAILY_LIMIT = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

// Any fixed number, used for no other lock.
const USAGE_LOCK = 6_100_001;

/**
 * Counts a request to the AI service, unless the user or all users together have
 * reached the limit for the last 24 hours. Call it before sending the request.
 */
export async function countAiRequest(
  userId: string,
): Promise<"counted" | "user-limit" | "demo-limit" | "total-limit"> {
  return prisma.$transaction(async (tx) => {
    // One at a time, so requests sent together cannot pass the limit.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${USAGE_LOCK}::bigint)`;

    // Older ones no longer matter.
    await tx.aiRequest.deleteMany({
      where: { createdAt: { lte: new Date(Date.now() - DAY_MS) } },
    });

    if ((await tx.aiRequest.count({ where: { userId } })) >= USER_DAILY_LIMIT) {
      return "user-limit";
    }
    const demo = { demoExpiresAt: { not: null } };
    if ((await tx.user.count({ where: { id: userId, ...demo } })) > 0) {
      const own = await tx.aiRequest.count({ where: { userId } });
      if (own >= DEMO_DAILY_LIMIT) return "demo-limit";
      const all = await tx.aiRequest.count({ where: { user: demo } });
      if (all >= ALL_DEMOS_DAILY_LIMIT) return "total-limit";
    }
    if ((await tx.aiRequest.count()) >= TOTAL_DAILY_LIMIT) return "total-limit";

    await tx.aiRequest.create({ data: { userId } });
    return "counted";
  });
}
