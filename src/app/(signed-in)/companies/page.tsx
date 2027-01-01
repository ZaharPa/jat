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
        <h1 className="page-title">Companies</h1>
        <Link href="/companies/new" className="btn btn-primary">
          Add company
        </Link>
      </div>

      {companies.length === 0 ? (
        <p className="text-muted">You have no companies yet.</p>
      ) : (
        <ul
          data-tone="green"
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-5"
        >
          {companies.map(({ id, name, website, location }) => (
            <li key={id} className="folder flex flex-col">
              <div className="folder-head">
                <span className="tab folder-tab h-4 w-20 p-0!" />
              </div>
              <div className="folder-body row min-h-16 flex-1 [overflow-wrap:anywhere]">
                <Link
                  href={`/companies/${id}/edit`}
                  className="text-xl font-extrabold hover:underline"
                >
                  {name}
                </Link>
                {(location || website) && (
                  <p className="flex flex-wrap gap-x-4">
                    {location && <span>{location}</span>}
                    {website && (
                      <a
                        href={website}
                        target="_blank"
                        rel="noreferrer"
                        className="link"
                      >
                        {website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                      </a>
                    )}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
