"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/lib/auth/actions";
import { PAGE_TONES } from "./tones";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/applications", label: "Applications" },
  { href: "/reminders", label: "Reminders" },
  { href: "/companies", label: "Companies" },
  { href: "/contacts", label: "Contacts" },
  { href: "/settings", label: "Settings" },
] as const;

/** The page as an open folder, with a tab for each section of JAT. */
export function PageFolder({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Only for narrow screens. On wide ones, all tabs are always there.
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // Pages inside a section, such as /companies/new, keep its tab marked.
  const current = LINKS.find(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`),
  );

  return (
    <div
      data-tone={current && PAGE_TONES[current.href]}
      // A page can ask for the window's full width, to fit more columns.
      className="mx-auto flex w-full max-w-[85rem] flex-1 flex-col px-2.5 pt-3 pb-10 has-data-full-width:max-w-none sm:px-6"
    >
      {/* As high as the open tab, so the page stays still while tabs grow. */}
      <header className="flex flex-wrap items-end gap-x-2 px-3 sm:px-5 tabs:h-[calc(3.6rem-3px)] tabs:flex-nowrap">
        <Link
          href="/dashboard"
          className="mr-1 self-center text-4xl font-black tracking-tight tabs:mr-4"
        >
          JAT
        </Link>
        {current && !isMenuOpen && (
          <span
            aria-hidden="true"
            data-current
            className="tab page-tab tabs:hidden"
          >
            {current.label}
          </span>
        )}
        <button
          type="button"
          aria-expanded={isMenuOpen}
          aria-controls="menu"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="btn mb-1.5 ml-auto tabs:hidden"
        >
          {isMenuOpen ? "Close" : "Menu"}
        </button>
        <div
          id="menu"
          className={`menu tabs:contents ${isMenuOpen ? "w-full pt-2 pb-4" : "max-tabs:hidden"}`}
        >
          <nav
            aria-label="Main"
            className="flex flex-col tabs:flex-row tabs:items-end tabs:gap-1.5"
          >
            {LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setIsMenuOpen(false)}
                aria-current={href === current?.href ? "page" : undefined}
                data-current={href === current?.href || undefined}
                data-tone={PAGE_TONES[href]}
                className="tab page-tab"
              >
                {label}
              </Link>
            ))}
          </nav>
          <form
            action={signOut}
            className="relative shrink-0 tabs:mb-1 tabs:ml-auto"
          >
            <button
              type="submit"
              className="btn whitespace-nowrap max-tabs:w-full max-tabs:justify-start max-tabs:rounded-[18px] max-tabs:py-3 max-tabs:text-lg tabs:border-transparent tabs:bg-transparent"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="panel">
        <div className="flex flex-col gap-7 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
