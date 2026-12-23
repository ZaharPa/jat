import { prisma } from "@/lib/prisma";
import { TIMEZONES } from "@/lib/time/timezones";

/**
 * Saves a user's timezone. An empty value means the browser's timezone.
 * Returns false, and saves nothing, if the value is not one JAT offers.
 */
export async function saveTimezone(
  userId: string,
  value: string,
): Promise<boolean> {
  if (value !== "" && !TIMEZONES.includes(value)) return false;

  await prisma.user.update({
    where: { id: userId },
    data: { timezone: value || null },
  });
  return true;
}
