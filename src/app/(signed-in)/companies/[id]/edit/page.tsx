import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompanyForm } from "@/components/company-form";
import { ConfirmDelete } from "@/components/confirm-delete";
import { requireUser } from "@/lib/auth/session";
import { removeCompany } from "@/lib/companies/actions";
import { countCompanyLinks, getCompany } from "@/lib/companies/companies";

export const metadata: Metadata = { title: "Edit company | JAT" };

export default async function EditCompanyPage({
  params,
}: PageProps<"/companies/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const company = await getCompany(user.id, id);
  if (!company) notFound();
  const { applications, archived, contacts } = await countCompanyLinks(
    user.id,
    id,
  );
  const uses: string[] = [];
  if (applications > 0) {
    const count = applications === 1 ? "1 application" : `${applications} applications`;
    uses.push(archived > 0 ? `${count} (${archived} archived)` : count);
  }
  if (contacts > 0) {
    uses.push(contacts === 1 ? "1 contact" : `${contacts} contacts`);
  }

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
      {uses.length > 0 ? (
        <p className="max-w-lg text-sm text-zinc-600 dark:text-zinc-400">
          You can’t delete this company because it has {uses.join(" and ")}.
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
