import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationBoard } from "@/components/application-board";
import { ApplicationFilters } from "@/components/application-filters";
import { ViewSwitch } from "@/components/view-switch";
import {
  DEFAULT_QUERY,
  getApplicationsHref,
  isNarrowed,
  parseApplicationQuery,
  SHOW_LABELS,
  type ApplicationQuery,
} from "@/lib/applications/application-query";
import {
  listApplications,
  listBoardApplications,
} from "@/lib/applications/applications";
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
  // The board has no search, filters, sorting or pages, so an address with any
  // of them shows the table.
  const isBoard =
    user.preferredView === "KANBAN" &&
    total > 0 &&
    getApplicationsHref(query) === "/applications";
  const isEmpty = total === 0 && !narrowed;
  const isArchive = query.show === "archived";
  const hasOnlyArchived =
    isEmpty &&
    !isArchive &&
    (await listApplications(user.id, { ...DEFAULT_QUERY, show: "archived" }))
      .total > 0;

  return (
    <>
      {/* As wide as on other pages, also above the full-width board. */}
      <div className="mx-auto flex w-full max-w-[61rem] flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
          {(!isEmpty || isArchive || hasOnlyArchived) && (
            <nav aria-label="Lists of applications" className="flex gap-4">
              {Object.entries(SHOW_LABELS).map(([show, label]) => (
                <Link
                  key={show}
                  href={getApplicationsHref({
                    ...DEFAULT_QUERY,
                    show: show as ApplicationQuery["show"],
                  })}
                  aria-current={query.show === show ? "page" : undefined}
                  className="py-1 text-zinc-600 hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:underline-offset-8 dark:text-zinc-400"
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
          {!isEmpty && !isArchive && (
            <ViewSwitch view={isBoard ? "KANBAN" : "TABLE"} />
          )}
        </div>
        <Link
          href="/applications/new"
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Add application
        </Link>
      </div>

      {isEmpty ? (
        <p className="text-zinc-600 dark:text-zinc-400">
          {isArchive
            ? "You have no archived applications."
            : hasOnlyArchived
              ? "All your applications are archived."
              : "You have no applications yet."}
        </p>
      ) : isBoard ? (
        <ApplicationBoard
          cards={(await listBoardApplications(user.id)).map((application) => ({
            id: application.id,
            jobTitle: application.jobTitle,
            companyName: application.company.name,
            status: application.status,
            appliedOn:
              application.appliedOn && formatDateOnly(application.appliedOn),
          }))}
        />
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

      {total > 0 && !isBoard && (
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

      {pageCount > 1 && !isBoard && (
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
