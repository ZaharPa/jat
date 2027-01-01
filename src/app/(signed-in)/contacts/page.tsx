import type { Metadata } from "next";
import Link from "next/link";
import { EmailLink } from "@/components/linked-contact";
import { requireUser } from "@/lib/auth/session";
import { listContacts } from "@/lib/contacts/contacts";
import { groupByLetter } from "@/lib/contacts/letters";

export const metadata: Metadata = { title: "Contacts | JAT" };

export default async function ContactsPage() {
  const user = await requireUser();
  const contacts = await listContacts(user.id);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Contacts</h1>
        <Link href="/contacts/new" className="btn btn-primary">
          Add contact
        </Link>
      </div>

      {contacts.length === 0 ? (
        <p className="text-muted">
          You have no contacts yet. Add recruiters and other people here, then
          link them to your applications.
        </p>
      ) : (
        <div data-tone="violet" className="box rows">
          {groupByLetter(contacts).map(({ letter, people }) => (
            <div key={letter} className="flex">
              <p
                aria-hidden="true"
                className="cell cell-side tone-text w-14 shrink-0 border-r-3 border-line pt-3.5 text-center text-3xl leading-none font-black sm:w-20 sm:text-4xl"
              >
                {letter}
              </p>
              <ul className="rows min-w-0 flex-1">
                {people.map(({ id, name, jobTitle, company, email, phone }) => (
                  <li
                    key={id}
                    className="row grid items-center gap-x-5 [overflow-wrap:anywhere] md:grid-cols-[2fr_2fr_1fr]"
                  >
                    <div>
                      <Link
                        href={`/contacts/${id}/edit`}
                        className="text-xl font-bold hover:underline"
                      >
                        {name}
                      </Link>
                      {(jobTitle || company) && (
                        <p>
                          {[jobTitle, company?.name].filter(Boolean).join(", ")}
                        </p>
                      )}
                    </div>
                    <p className="empty:max-md:hidden">
                      {email && <EmailLink email={email} />}
                    </p>
                    <p className="empty:max-md:hidden">{phone}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
