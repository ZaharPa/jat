import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApplicationForm } from "@/components/application-form";
import { toFormValues } from "@/lib/applications/application-input";
import { getApplication } from "@/lib/applications/applications";
import { getCurrencyChoices } from "@/lib/applications/options";
import { requireUser } from "@/lib/auth/session";
import { listCompanies } from "@/lib/companies/companies";

export const metadata: Metadata = { title: "Edit application | JAT" };

export default async function EditApplicationPage({
  params,
}: PageProps<"/applications/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const application = await getApplication(user.id, id);
  if (!application) notFound();
  const companies = await listCompanies(user.id);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Edit application
      </h1>
      <ApplicationForm
        application={{
          id: application.id,
          values: toFormValues(application),
        }}
        companies={companies.map(({ id, name }) => ({ id, name }))}
        currencies={getCurrencyChoices()}
      />
    </>
  );
}
