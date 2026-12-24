import type { Metadata } from "next";
import { ApplicationForm } from "@/components/application-form";
import { CURRENCIES } from "@/lib/applications/options";
import { requireUser } from "@/lib/auth/session";
import { listCompanies } from "@/lib/companies/companies";

export const metadata: Metadata = { title: "Add application | JAT" };

export default async function NewApplicationPage() {
  const user = await requireUser();
  const companies = await listCompanies(user.id);
  // Named here because browsers can name them differently from the server.
  const names = new Intl.DisplayNames("en", { type: "currency" });

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Add application</h1>
      <ApplicationForm
        companies={companies.map(({ id, name }) => ({ id, name }))}
        currencies={CURRENCIES.map((code) => ({
          code,
          name: names.of(code) ?? code,
        }))}
      />
    </>
  );
}
