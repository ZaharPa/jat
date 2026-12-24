import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PastEventForm } from "@/components/past-event-form";
import { StatusForm } from "@/components/status-form";
import { StatusHistory } from "@/components/status-history";
import { getApplication } from "@/lib/applications/applications";
import {
  EMPLOYMENT_TYPE_LABELS,
  STATUS_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "@/lib/applications/options";
import { formatSalary } from "@/lib/applications/salary";
import { listStatusHistory } from "@/lib/applications/status-history";
import { requireUser } from "@/lib/auth/session";
import { formatDateOnly } from "@/lib/time/format";

export const metadata: Metadata = { title: "Application | JAT" };

export default async function ApplicationPage({
  params,
}: PageProps<"/applications/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const application = await getApplication(user.id, id);
  if (!application) notFound();
  const history = await listStatusHistory(user.id, application.id);

  const { appliedOn, workArrangement, employmentType, jobUrl, jobDescription } =
    application;

  return (
    <>
      <Link href="/applications" className="self-start text-sm underline">
        All applications
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col items-start gap-2 [overflow-wrap:anywhere]">
          <h1 className="text-2xl font-semibold tracking-tight">
            {application.jobTitle}
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            {application.company.name}
          </p>
          <p className="rounded-full border border-current px-2 py-0.5 text-sm">
            {STATUS_LABELS[application.status]}
          </p>
        </div>
        <Link
          href={`/applications/${application.id}/edit`}
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Edit
        </Link>
      </div>

      {/* The edit page links here. */}
      <div id="change-status">
        <StatusForm applicationId={application.id} status={application.status} />
      </div>

      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Detail label="Application date">
          {appliedOn && formatDateOnly(appliedOn)}
        </Detail>
        <Detail label="Location">{application.location}</Detail>
        <Detail label="Work arrangement">
          {workArrangement && WORK_ARRANGEMENT_LABELS[workArrangement]}
        </Detail>
        <Detail label="Employment type">
          {employmentType && EMPLOYMENT_TYPE_LABELS[employmentType]}
        </Detail>
        <Detail label="Salary">{formatSalary(application)}</Detail>
        <Detail label="Job link">
          {jobUrl && (
            <a
              href={jobUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {jobUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </a>
          )}
        </Detail>
        <Detail label="Job description" wide>
          {jobDescription}
        </Detail>
      </dl>

      <section aria-labelledby="history" className="flex flex-col gap-4">
        <h2 id="history" className="text-lg font-semibold tracking-tight">
          Status history
        </h2>
        <PastEventForm applicationId={application.id} timezone={user.timezone} />
        <StatusHistory entries={history} timezone={user.timezone} />
      </section>
    </>
  );
}

type DetailProps = {
  label: string;
  /** Takes the whole row. */
  wide?: boolean;
  children: React.ReactNode;
};

function Detail({ label, wide = false, children }: DetailProps) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-sm text-zinc-600 dark:text-zinc-400">{label}</dt>
      <dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">
        {children ?? (
          <span className="text-zinc-600 dark:text-zinc-400">Not set</span>
        )}
      </dd>
    </div>
  );
}
