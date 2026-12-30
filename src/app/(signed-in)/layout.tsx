import Link from "next/link";
import { MainNav } from "@/components/main-nav";
import { signOut } from "@/lib/auth/actions";

/**
 * The header around every page for signed-in users. It does not protect them:
 * each page calls requireUser itself.
 */
export default function SignedInLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-zinc-300 dark:border-zinc-700">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3 sm:gap-x-6">
          <Link href="/workspace" className="text-lg font-semibold tracking-tight">
            JAT
          </Link>
          <MainNav />
          <form action={signOut} className="ml-auto">
            <button
              type="submit"
              className="rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium dark:border-zinc-600"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-8 has-data-full-width:max-w-none">
        {children}
      </main>
    </>
  );
}
