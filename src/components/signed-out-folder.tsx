"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Tone } from "./tones";

const TABS: { href: string; label: string; tone: Tone }[] = [
  { href: "/sign-in", label: "Sign in", tone: "yellow" },
  { href: "/register", label: "Create an account", tone: "violet" },
];

/** A small folder for signing in and everything around it. */
export function SignedOutFolder({
  hideRegistration = false,
  children,
}: {
  hideRegistration?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const current = TABS.find(({ href }) => href === pathname);

  return (
    <div
      data-tone={current?.tone ?? "yellow"}
      className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-3 py-10"
    >
      <Link
        href="/"
        className="mb-7 self-center text-6xl leading-none font-black tracking-tight"
      >
        JAT
      </Link>
      {current && (
        <nav aria-label="Account" className="flex items-end gap-1.5 px-5">
          {TABS.filter(
            // The tab of the open page always stays.
            ({ href }) =>
              !hideRegistration || href !== "/register" || href === pathname,
          ).map(({ href, label, tone }) => (
            <Link
              key={href}
              href={href}
              aria-current={href === pathname ? "page" : undefined}
              data-current={href === pathname || undefined}
              data-tone={tone}
              className="tab page-tab max-sm:px-3"
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
      <main className="panel">
        <div className="flex flex-col gap-5 px-5 py-6 sm:px-8 sm:py-7">
          {children}
        </div>
      </main>
    </div>
  );
}
