"use server";

import { redirect } from "next/navigation";
import { callAuth } from "@/lib/auth/request";
import { getCurrentUser } from "@/lib/auth/session";
import { isDemoUser } from "./demo-user";

export type DemoState = { error?: string };

/** Opens a new demo with fresh sample data. */
export async function startDemo(): Promise<DemoState> {
  const user = await getCurrentUser();
  // A demo would sign them out of their own account.
  if (user && !isDemoUser(user)) redirect("/dashboard");

  const result = await callAuth("/start-demo");
  if (!result.ok) {
    return {
      error:
        result.status === 429 || result.code === "TOO_MANY_DEMOS"
          ? "Too many demos have been opened. Try again later."
          : "The demo did not open. Try again.",
    };
  }

  redirect("/dashboard");
}
