import type { PreferredView } from "@/generated/prisma/enums";
import { VIEW_LABELS } from "@/lib/applications/options";
import { prisma } from "@/lib/prisma";

/**
 * Saves how a user wants to see their applications. Returns false, and saves
 * nothing, if the value is not a view.
 */
export async function savePreferredView(
  userId: string,
  value: unknown,
): Promise<boolean> {
  if (typeof value !== "string" || !Object.hasOwn(VIEW_LABELS, value)) {
    return false;
  }

  await prisma.user.update({
    where: { id: userId },
    data: { preferredView: value as PreferredView },
  });
  return true;
}
