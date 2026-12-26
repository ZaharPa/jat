import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompanyForm } from "@/components/company-form";
import { ConfirmDelete } from "@/components/confirm-delete";
import { requireUser } from "@/lib/auth/session";
import { removeCompany } from "@/lib/companies/actions";
import { countCompanyApplications, getCompany } from "@/lib/companies/companies";

export const metadata: Metadata = { title: "Edit company | JAT" };

export default async function EditCompanyPage({
  params,
}: PageProps<"/companies/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const company = await getCompany(user.id, id);
  if (!company) notFound();
  const { total, archived } = await countCompanyApplications(user.id, id);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Edit company</h1>
      <CompanyForm
        company={{
          id: company.id,
          name: company.name,
          website: company.website ?? "",
          location: company.location ?? "",
          notes: company.notes ?? "",
        }}
      />
      {total > 0 ? (
        <p className="max-w-lg text-sm text-zinc-600 dark:text-zinc-400">
          You can’t delete this company because it has{" "}
          {total === 1 ? "1 application" : `${total} applications`}
          {archived > 0 && ` (${archived} archived)`}.
        </p>
      ) : (
        <ConfirmDelete
          label="Delete company"
          question={`Delete “${company.name}”? This cannot be undone.`}
          action={removeCompany.bind(null, company.id)}
        />
      )}
    </>
  );
}
