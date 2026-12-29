import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConfirmDelete } from "@/components/confirm-delete";
import { ContactForm } from "@/components/contact-form";
import { requireUser } from "@/lib/auth/session";
import { listCompanies } from "@/lib/companies/companies";
import { removeContact } from "@/lib/contacts/actions";
import { getContact, listContactApplications } from "@/lib/contacts/contacts";

export const metadata: Metadata = { title: "Edit contact | JAT" };

export default async function EditContactPage({
  params,
}: PageProps<"/contacts/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const contact = await getContact(user.id, id);
  if (!contact) notFound();
  const [companies, applications] = await Promise.all([
    listCompanies(user.id),
    listContactApplications(user.id, contact.id),
  ]);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Edit contact</h1>
      <ContactForm
        contact={{
          id: contact.id,
          values: {
            name: contact.name,
            companyId: contact.companyId ?? "",
            jobTitle: contact.jobTitle ?? "",
            email: contact.email ?? "",
            phone: contact.phone ?? "",
            linkedinUrl: contact.linkedinUrl ?? "",
            notes: contact.notes ?? "",
          },
        }}
        companies={companies.map(({ id, name }) => ({ id, name }))}
      />
      <ConfirmDelete
        label="Delete contact"
        question={
          <>
            <p>Delete “{contact.name}”? This cannot be undone.</p>
            {applications.length > 0 && (
              <>
                <p className="mt-2">
                  The contact will be removed from{" "}
                  {applications.length === 1
                    ? "this application, which stays"
                    : `these ${applications.length} applications, which stay`}
                  :
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {applications.map(({ id, jobTitle, company, archivedAt }) => (
                    <li key={id}>
                      {jobTitle} at {company.name}
                      {archivedAt && " (archived)"}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        }
        action={removeContact.bind(null, contact.id)}
      />
    </>
  );
}
