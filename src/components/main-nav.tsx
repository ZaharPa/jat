"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/workspace", label: "Workspace" },
  { href: "/applications", label: "Applications" },
  { href: "/reminders", label: "Reminders" },
  { href: "/companies", label: "Companies" },
  { href: "/contacts", label: "Contacts" },
  { href: "/settings", label: "Settings" },
] as const;

export function MainNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      // On phones, the links get their own row below the name and Sign out.
      className="flex flex-wrap gap-x-4 max-sm:order-last max-sm:w-full"
    >
      {LINKS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          // Pages inside a section, such as /companies/new, keep its link marked.
          aria-current={
            pathname === href || pathname.startsWith(`${href}/`)
              ? "page"
              : undefined
          }
          className="py-1 text-zinc-600 hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:underline-offset-8 dark:text-zinc-400"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
