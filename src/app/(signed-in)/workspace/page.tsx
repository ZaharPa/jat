import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Your workspace | JAT" };

export default async function WorkspacePage() {
  const user = await requireUser();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Your workspace</h1>
      <p className="break-words text-zinc-600 dark:text-zinc-400">
        Signed in as {user.name} ({user.email})
      </p>
    </>
  );
}
