import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationFilters } from "@/components/application-filters";
import {
  getApplicationsHref,
  isNarrowed,
  parseApplicationQuery,
} from "@/lib/applications/application-query";
import { listApplications } from "@/lib/applications/applications";
import { STATUS_LABELS } from "@/lib/applications/options";
import { requireUser } from "@/lib/auth/session";
import { formatDateOnly } from "@/lib/time/format";

export const metadata: Metadata = { title: "Applications | JAT" };

export default async function ApplicationsPage({
  searchParams,
}: PageProps<"/applications">) {
  const user = await requireUser();
  const query = parseApplicationQuery(await searchParams);
  const { applications, total, page, pageCount } = await listApplications(
    user.id,
    query,
  );
  const narrowed = isNarrowed(query);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
        <Link
          href="/applications/new"
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Add application
        </Link>
      </div>

      {total === 0 && !narrowed ? (
        <p className="text-zinc-600 dark:text-zinc-400">
          You have no applications yet.
        </p>
      ) : (
        <>
          <ApplicationFilters query={query} />
          <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
            {total === 0
              ? "No applications match your search and filters."
              : `${total} ${total === 1 ? "application" : "applications"}${narrowed ? " found" : ""}`}
          </p>
        </>
      )}

      {total > 0 && (
        <table className="w-full border-y border-zinc-300 text-left dark:border-zinc-700">
          <thead className="text-sm text-zinc-600 dark:text-zinc-400">
            <tr>
              <th scope="col" className="py-2 font-medium">
                Job
              </th>
              <th scope="col" className="px-3 py-2 font-medium sm:px-6">
                Status
              </th>
              <th scope="col" className="py-2 font-medium">
                Applied
              </th>
            </tr>
          </thead>
          <tbody>
            {applications.map(({ id, jobTitle, status, appliedOn, company }) => (
              <tr
                key={id}
                className="border-t border-zinc-300 dark:border-zinc-700"
              >
                <td className="w-full py-3 [overflow-wrap:anywhere]">
                  <Link
                    href={`/applications/${id}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {jobTitle}
                  </Link>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {company.name}
                  </p>
                </td>
                <td className="px-3 py-3 text-sm sm:px-6">
                  <span className="rounded-full border border-current px-2 py-0.5">
                    {STATUS_LABELS[status]}
                  </span>
                </td>
                <td className="py-3 text-sm whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                  {appliedOn ? formatDateOnly(appliedOn) : "Not set"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
          {page > 1 && (
            <Link
              href={getApplicationsHref({ ...query, page: page - 1 })}
              className="underline"
            >
              Previous
            </Link>
          )}
          <span>
            Page {page} of {pageCount}
          </span>
          {page < pageCount && (
            <Link
              href={getApplicationsHref({ ...query, page: page + 1 })}
              className="underline"
            >
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
