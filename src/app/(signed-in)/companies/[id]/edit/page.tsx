import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompanyForm } from "@/components/company-form";
import { DeleteCompany } from "@/components/delete-company";
import { requireUser } from "@/lib/auth/session";
import { getCompany } from "@/lib/companies/companies";

export const metadata: Metadata = { title: "Edit company | JAT" };

export default async function EditCompanyPage({
  params,
}: PageProps<"/companies/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const company = await getCompany(user.id, id);
  if (!company) notFound();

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
      <DeleteCompany id={company.id} name={company.name} />
    </>
  );
}
