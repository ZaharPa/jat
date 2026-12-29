import type { Metadata } from "next";
import Link from "next/link";
import { EmailLink } from "@/components/linked-contact";
import { requireUser } from "@/lib/auth/session";
import { listContacts } from "@/lib/contacts/contacts";

export const metadata: Metadata = { title: "Contacts | JAT" };

export default async function ContactsPage() {
  const user = await requireUser();
  const contacts = await listContacts(user.id);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Contacts</h1>
        <Link
          href="/contacts/new"
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Add contact
        </Link>
      </div>

      {contacts.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">
          You have no contacts yet. Add recruiters and other people here, then
          link them to your applications.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
          {contacts.map(({ id, name, jobTitle, company, email, phone }) => (
            <li key={id} className="flex flex-col gap-1 py-3">
              <Link
                href={`/contacts/${id}/edit`}
                className="self-start font-medium underline-offset-4 [overflow-wrap:anywhere] hover:underline"
              >
                {name}
              </Link>
              {(jobTitle || company || email || phone) && (
                <p className="flex flex-wrap gap-x-4 text-sm [overflow-wrap:anywhere] text-zinc-600 dark:text-zinc-400">
                  {(jobTitle || company) && (
                    <span>
                      {[jobTitle, company?.name].filter(Boolean).join(", ")}
                    </span>
                  )}
                  {email && <EmailLink email={email} />}
                  {phone && <span>{phone}</span>}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
