import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { requireUser } from "@/lib/auth/session";
import { listCompanies } from "@/lib/companies/companies";

export const metadata: Metadata = { title: "Add contact | JAT" };

export default async function NewContactPage() {
  const user = await requireUser();
  const companies = await listCompanies(user.id);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Add contact</h1>
      <ContactForm companies={companies.map(({ id, name }) => ({ id, name }))} />
    </>
  );
}
