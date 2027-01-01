import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationBoard } from "@/components/application-board";
import { ApplicationFilters } from "@/components/application-filters";
import { NextPill } from "@/components/next-pill";
import { STATUS_TONES } from "@/components/tones";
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
import { listNextActivities } from "@/lib/applications/next-activity";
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

  const boardApplications = isBoard ? await listBoardApplications(user.id) : [];
  const nextActivities = await listNextActivities(
    user.id,
    (isBoard ? boardApplications : applications).map(({ id }) => id),
    new Date(),
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <h1 className="page-title">Applications</h1>
          {!isEmpty && !isArchive && (
            <ViewSwitch view={isBoard ? "KANBAN" : "TABLE"} />
          )}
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
                  className="action flex items-center aria-[current=page]:font-bold aria-[current=page]:no-underline"
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
        </div>
        <Link href="/applications/new" className="btn btn-primary">
          Add application
        </Link>
      </div>

      {isEmpty ? (
        <p className="text-muted">
          {isArchive
            ? "You have no archived applications."
            : hasOnlyArchived
              ? "All your applications are archived."
              : "You have no applications yet."}
        </p>
      ) : isBoard ? (
        <ApplicationBoard
          timezone={user.timezone}
          cards={boardApplications.map((application) => ({
            id: application.id,
            jobTitle: application.jobTitle,
            companyName: application.company.name,
            status: application.status,
            appliedOn:
              application.appliedOn && formatDateOnly(application.appliedOn),
            next: nextActivities.get(application.id),
          }))}
        />
      ) : (
        <>
          <ApplicationFilters query={query} />
          <p role="status" className="-my-2 text-sm text-muted">
            {total === 0
              ? "No applications match your search and filters."
              : `${total} ${total === 1 ? "application" : "applications"}${narrowed ? " found" : ""}`}
          </p>
        </>
      )}

      {total > 0 && !isBoard && (
        <div className="box">
          <table className="rows w-full text-left">
            <thead className="text-sm">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold sm:px-5">
                  Status
                </th>
                <th scope="col" className="px-3 py-2.5 font-semibold sm:px-5">
                  Job
                </th>
                <th
                  scope="col"
                  className="px-5 py-2.5 font-semibold max-md:hidden"
                >
                  Next
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 text-right font-semibold sm:px-5"
                >
                  Applied
                </th>
              </tr>
            </thead>
            <tbody className="rows">
              {applications.map(
                ({ id, jobTitle, status, appliedOn, company }) => {
                  const next = nextActivities.get(id);
                  return (
                    <tr key={id}>
                      <td
                        data-tone={STATUS_TONES[status]}
                        className="cell cell-side border-r-3 border-line px-3 py-3 font-bold sm:px-5"
                      >
                        {STATUS_LABELS[status]}
                      </td>
                      <td className="w-full px-3 py-3 [overflow-wrap:anywhere] sm:px-5">
                        <Link
                          href={`/applications/${id}`}
                          className="item-title hover:underline"
                        >
                          {jobTitle}
                        </Link>
                        <p>{company.name}</p>
                        {next && (
                          <p className="pt-1 md:hidden">
                            <NextPill next={next} timezone={user.timezone} />
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3 max-md:hidden">
                        {next && (
                          <div className="w-max max-w-60">
                            <NextPill next={next} timezone={user.timezone} />
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right text-sm sm:px-5 sm:text-base sm:whitespace-nowrap">
                        {appliedOn ? (
                          formatDateOnly(appliedOn)
                        ) : (
                          <span className="text-muted">Not set</span>
                        )}
                      </td>
                    </tr>
                  );
                },
              )}
            </tbody>
          </table>
        </div>
      )}

      {pageCount > 1 && !isBoard && (
        <nav aria-label="Pages" className="flex items-center gap-4 text-sm">
          {page > 1 && (
            <Link
              href={getApplicationsHref({ ...query, page: page - 1 })}
              className="link"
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
              className="link"
            >
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
