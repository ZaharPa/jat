import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

/** Returns the signed-in user, or null. Checks the session in the database. */
export const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/**
 * Returns the signed-in user and sends signed-out visitors to the sign-in page.
 * Call it in every protected page and Server Action: a layout does not protect
 * the pages inside it.
 */
export async function requireUser() {
  return (await getCurrentUser()) ?? redirect("/sign-in");
}
