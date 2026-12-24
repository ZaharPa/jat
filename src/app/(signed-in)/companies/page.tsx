import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { listCompanies } from "@/lib/companies/companies";

export const metadata: Metadata = { title: "Companies | JAT" };

export default async function CompaniesPage() {
  const user = await requireUser();
  const companies = await listCompanies(user.id);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Companies</h1>
        <Link
          href="/companies/new"
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Add company
        </Link>
      </div>

      {companies.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">
          You have no companies yet.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
          {companies.map(({ id, name, website, location }) => (
            <li key={id} className="flex flex-col gap-1 py-3">
              <Link
                href={`/companies/${id}/edit`}
                className="self-start font-medium underline-offset-4 [overflow-wrap:anywhere] hover:underline"
              >
                {name}
              </Link>
              {(location || website) && (
                <p className="flex flex-wrap gap-x-4 text-sm [overflow-wrap:anywhere] text-zinc-600 dark:text-zinc-400">
                  {location && <span>{location}</span>}
                  {website && (
                    <a
                      href={website}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                    </a>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
