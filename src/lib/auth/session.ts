import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isExpiredDemo } from "@/lib/demo/demo-user";
import { prisma } from "@/lib/prisma";
import { auth } from "./auth";
import { getExtendedExpiry } from "./session-lifetime";

/**
 * Returns the signed-in user, or null. Checks the session in the database and
 * extends it, so people who keep using JAT stay signed in.
 */
export const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || isExpiredDemo(session.user, new Date())) return null;

  const { id, rememberMe, expiresAt } = session.session;
  const extended = getExtendedExpiry(
    { rememberMe: rememberMe === true, expiresAt },
    new Date(),
  );
  if (extended) {
    // Unlike update, this does not fail if the session was just signed out.
    await prisma.session.updateMany({
      where: { id },
      data: { expiresAt: extended },
    });
  }

  return session.user;
});

/**
 * Returns the signed-in user and sends signed-out visitors to the sign-in page.
 * Call it in every protected page and Server Action: a layout does not protect
 * the pages inside it.
 */
export async function requireUser() {
  return (await getCurrentUser()) ?? redirect("/sign-in");
}
