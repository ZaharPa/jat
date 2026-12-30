import type { Metadata } from "next";
import { ApplicationForm } from "@/components/application-form";
import { AI_SERVICE_NAME, isAiEnabled } from "@/lib/ai/ai";
import { getCurrencyChoices } from "@/lib/applications/options";
import { requireUser } from "@/lib/auth/session";
import { listCompanies } from "@/lib/companies/companies";

export const metadata: Metadata = { title: "Add application | JAT" };

export default async function NewApplicationPage() {
  const user = await requireUser();
  const companies = await listCompanies(user.id);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Add application</h1>
      <ApplicationForm
        companies={companies.map(({ id, name }) => ({ id, name }))}
        currencies={getCurrencyChoices()}
        aiService={isAiEnabled() ? AI_SERVICE_NAME : undefined}
      />
    </>
  );
}
