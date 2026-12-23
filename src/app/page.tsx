import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Welcome to JAT</h1>
      <p className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
        One place to keep track of your job search.
      </p>
      <div className="flex gap-3">
        <Link
          href="/register"
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Create an account
        </Link>
        <Link
          href="/sign-in"
          className="rounded-md border border-zinc-400 px-4 py-2 font-medium dark:border-zinc-600"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
