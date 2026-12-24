"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/workspace", label: "Workspace" },
  { href: "/companies", label: "Companies" },
  { href: "/settings", label: "Settings" },
] as const;

export function MainNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex gap-4">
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
