import type { Metadata } from "next";
import { signOut } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Your workspace | JAT" };

export default async function WorkspacePage() {
  const user = await requireUser();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Your workspace</h1>
      <p className="max-w-full break-words text-zinc-600 dark:text-zinc-400">
        Signed in as {user.name} ({user.email})
      </p>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-md border border-zinc-400 px-4 py-2 font-medium dark:border-zinc-600"
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
