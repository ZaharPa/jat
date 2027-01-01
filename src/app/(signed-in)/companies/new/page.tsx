import type { Metadata } from "next";
import { CompanyForm } from "@/components/company-form";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Add company | JAT" };

export default async function NewCompanyPage() {
  await requireUser();

  return (
    <>
      <h1 className="page-title">Add company</h1>
      <CompanyForm />
    </>
  );
}
