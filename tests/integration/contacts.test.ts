import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  createApplication,
  deleteApplication,
  setArchived,
} from "@/lib/applications/applications";
import {
  countCompanyLinks,
  createCompany,
  deleteCompany,
} from "@/lib/companies/companies";
import {
  linkContact,
  listLinkedContacts,
  unlinkContact,
  updateContactRole,
} from "@/lib/contacts/contact-links";
import {
  createContact,
  deleteContact,
  findMatchingContact,
  getContact,
  listContactApplications,
  listContacts,
  updateContact,
} from "@/lib/contacts/contacts";
import { prisma } from "@/lib/prisma";

let adaId: string;
let graceId: string;
let applicationId: string;
let contactId: string;

const addApplication = async (userId: string, jobTitle = "Developer") =>
  (await createApplication(userId, {
    company: { newName: "Acme" },
    jobTitle,
    status: "SAVED",
  }))!.id;
const addContact = async (userId: string, name: string, email?: string) => {
  expect(await createContact(userId, { name, email })).toBe("saved");
  return (await prisma.contact.findFirstOrThrow({ where: { userId, name } })).id;
};
const findContacts = () => prisma.contact.findMany({ orderBy: { id: "asc" } });
const findLinks = () =>
  prisma.applicationContact.findMany({ orderBy: { createdAt: "asc" } });

beforeEach(async () => {
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
  applicationId = await addApplication(adaId);
  contactId = await addContact(adaId, "Olena", "olena@acme.com");
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

describe("contacts", () => {
  it("can exist without a company, and be changed and deleted", async () => {
    expect(await getContact(adaId, contactId)).toMatchObject({
      name: "Olena",
      companyId: null,
    });

    const company = await createCompany(adaId, { name: "Globex" });
    expect(
      await updateContact(adaId, contactId, {
        name: "Olena K",
        companyId: company.id,
      }),
    ).toBe("saved");
    expect(await listContacts(adaId)).toMatchObject([
      { name: "Olena K", email: "olena@acme.com", company: { name: "Globex" } },
    ]);

    expect(await deleteContact(adaId, contactId)).toBe("deleted");
    expect(await deleteContact(adaId, contactId)).toBe("not-found");
    expect(await listContacts(adaId)).toEqual([]);
  });

  it("refuse a company that is missing or another user's", async () => {
    const other = await createCompany(graceId, { name: "Globex" });
    const before = await findContacts();

    for (const companyId of [other.id, randomUUID(), "wrong"]) {
      const input = { name: "New", companyId };
      expect(await createContact(adaId, input)).toBe("no-company");
      expect(await updateContact(adaId, contactId, input)).toBe("no-company");
    }
    expect(await findContacts()).toEqual(before);
  });

  it("block deleting their company", async () => {
    const { id: companyId } = await createCompany(adaId, { name: "Globex" });
    await updateContact(adaId, contactId, { name: "Olena", companyId });

    expect(await countCompanyLinks(adaId, companyId)).toEqual({
      applications: 0,
      archived: 0,
      contacts: 1,
    });
    expect(await countCompanyLinks(graceId, companyId)).toMatchObject({
      contacts: 0,
    });
    expect(await deleteCompany(adaId, companyId)).toBe("in-use");
    await updateContact(adaId, contactId, { name: "Olena", companyId: null });
    expect(await deleteCompany(adaId, companyId)).toBe("deleted");
  });

  it("ignore an owner or ID in the input", async () => {
    const input = { name: "Sneaky", id: randomUUID(), userId: graceId };
    await createContact(adaId, input);
    await updateContact(adaId, contactId, input);

    const stored = await findContacts();
    expect(stored.map(({ userId }) => userId)).toEqual([adaId, adaId]);
    expect(stored.map(({ id }) => id)).not.toContain(input.id);
  });

  it("are deleted with their user, along with companies and links", async () => {
    const { id: companyId } = await createCompany(adaId, { name: "Globex" });
    await updateContact(adaId, contactId, { name: "Olena", companyId });
    await linkContact(adaId, applicationId, contactId, null);
    const gracesId = await addContact(graceId, "Taras");

    await prisma.user.delete({ where: { id: adaId } });
    expect((await findContacts()).map(({ id }) => id)).toEqual([gracesId]);
    expect(await findLinks()).toEqual([]);
  });
});

it("finds a contact with the same email in the user's own workspace", async () => {
  const email = "OLENA@acme.com";
  expect(await findMatchingContact(adaId, email)).toMatchObject({
    id: contactId,
  });
  expect(await findMatchingContact(adaId, "other@acme.com")).toBeNull();
  expect(await findMatchingContact(graceId, email)).toBeNull();

  // When editing, only a change to a matching email counts.
  expect(await findMatchingContact(adaId, email, contactId)).toBeNull();
  const second = await addContact(adaId, "Taras", "taras@acme.com");
  expect(await findMatchingContact(adaId, email, second)).not.toBeNull();
  await updateContact(adaId, second, { name: "Taras", email });
  expect(await findMatchingContact(adaId, email, second)).toBeNull();
});

describe("links", () => {
  it("connect a contact to several applications, once each", async () => {
    const other = await addApplication(adaId, "Designer");
    expect(await linkContact(adaId, applicationId, contactId, "Recruiter")).toBe(
      "saved",
    );
    expect(await linkContact(adaId, applicationId, contactId, "Again")).toBe(
      "already-linked",
    );
    expect(await linkContact(adaId, other, contactId, null)).toBe("saved");

    expect(await listLinkedContacts(adaId, applicationId)).toMatchObject([
      { id: contactId, name: "Olena", role: "Recruiter" },
    ]);
    expect(await listLinkedContacts(adaId, other)).toMatchObject([
      { id: contactId, role: null },
    ]);
  });

  it("can change role and be removed, which keeps the contact", async () => {
    const other = await addApplication(adaId, "Designer");
    await linkContact(adaId, applicationId, contactId, null);
    await linkContact(adaId, other, contactId, "Keep");
    const change = (role: string | null) =>
      updateContactRole(adaId, applicationId, contactId, role);

    expect(await change("Hiring manager")).toBe("saved");
    expect(await listLinkedContacts(adaId, applicationId)).toMatchObject([
      { role: "Hiring manager" },
    ]);
    expect(await unlinkContact(adaId, applicationId, contactId)).toBe("removed");
    expect(await unlinkContact(adaId, applicationId, contactId)).toBe(
      "not-found",
    );
    expect(await change("Late")).toBe("no-contact");
    expect(await findLinks()).toMatchObject([
      { applicationId: other, role: "Keep" },
    ]);
    expect(await getContact(adaId, contactId)).not.toBeNull();
  });

  it("cannot change while the application is archived", async () => {
    const other = await addContact(adaId, "Taras");
    await linkContact(adaId, applicationId, contactId, "Recruiter");
    await setArchived(adaId, applicationId, true);
    const before = await findLinks();
    const changes = {
      add: () => linkContact(adaId, applicationId, other, null),
      update: () => updateContactRole(adaId, applicationId, contactId, "New"),
      remove: () => unlinkContact(adaId, applicationId, contactId),
    };

    for (const [name, change] of Object.entries(changes)) {
      expect(await change(), name).toBe("archived");
    }
    expect(await findLinks()).toEqual(before);
    expect(await listLinkedContacts(adaId, applicationId)).toHaveLength(1);

    await setArchived(adaId, applicationId, false);
    for (const [name, change] of Object.entries(changes)) {
      expect(await change(), name).not.toBe("archived");
    }
    expect(await findLinks()).toMatchObject([{ contactId: other }]);
  });

  it("go when the contact is deleted, also from archived applications", async () => {
    const archived = await addApplication(adaId, "Designer");
    const unrelated = await addApplication(adaId, "Tester");
    const kept = await addContact(adaId, "Taras");
    await linkContact(adaId, applicationId, contactId, null);
    await linkContact(adaId, archived, contactId, null);
    await linkContact(adaId, unrelated, kept, null);
    await setArchived(adaId, archived, true);

    // What the confirmation names.
    const affected = await listContactApplications(adaId, contactId);
    expect(affected).toMatchObject([
      { jobTitle: "Designer", archivedAt: expect.any(Date) },
      { jobTitle: "Developer", archivedAt: null, company: { name: "Acme" } },
    ]);

    expect(await deleteContact(adaId, contactId)).toBe("deleted");
    expect(await findLinks()).toMatchObject([{ contactId: kept }]);
    expect(await prisma.application.count()).toBe(3);
  });

  it("go when the application is deleted, and the contact stays", async () => {
    await linkContact(adaId, applicationId, contactId, null);

    expect(await deleteApplication(adaId, applicationId)).toBe("deleted");
    expect(await findLinks()).toEqual([]);
    expect(await getContact(adaId, contactId)).not.toBeNull();
  });
});

describe("another user", () => {
  it("cannot see, change or delete a contact", async () => {
    await linkContact(adaId, applicationId, contactId, "Recruiter");
    const before = await findContacts();

    expect(await listContacts(graceId)).toEqual([]);
    for (const id of [contactId, randomUUID(), "wrong"]) {
      expect(await getContact(graceId, id)).toBeNull();
      expect(await listContactApplications(graceId, id)).toEqual([]);
      expect(await updateContact(graceId, id, { name: "Mine" })).toBe(
        "not-found",
      );
      expect(await deleteContact(graceId, id)).toBe("not-found");
    }
    expect(await findContacts()).toEqual(before);
    expect(await findLinks()).toHaveLength(1);
  });

  it("cannot see, add, change or remove links", async () => {
    await linkContact(adaId, applicationId, contactId, "Recruiter");
    const gracesApplication = await addApplication(graceId);
    const gracesContact = await addContact(graceId, "Taras");
    const before = await findLinks();

    for (const id of [applicationId, randomUUID(), "wrong"]) {
      expect(await listLinkedContacts(graceId, id)).toEqual([]);
      expect(await linkContact(graceId, id, gracesContact, null)).toBe(
        "not-found",
      );
      expect(await updateContactRole(graceId, id, contactId, "New")).toBe(
        "not-found",
      );
      expect(await unlinkContact(graceId, id, contactId)).toBe("not-found");
    }
    for (const id of [contactId, randomUUID(), "wrong"]) {
      expect(await linkContact(graceId, gracesApplication, id, null)).toBe(
        "no-contact",
      );
    }
    expect(await findLinks()).toEqual(before);
  });

  it("is refused by the database itself", async () => {
    for (const userId of [adaId, graceId]) {
      await expect(
        prisma.applicationContact.create({
          data: {
            applicationId,
            contactId: await addContact(graceId, `Taras ${userId}`),
            userId,
          },
        }),
      ).rejects.toMatchObject({ code: "P2003" });
    }
  });
});
