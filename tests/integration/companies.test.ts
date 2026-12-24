import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  createCompany,
  deleteCompany,
  findMatchingCompany,
  getCompany,
  listCompanies,
  updateCompany,
} from "@/lib/companies/companies";
import { prisma } from "@/lib/prisma";

type Company = Awaited<ReturnType<typeof createCompany>>;

let adaId: string;
let graceId: string;
let adasCompany: Company;
let gracesCompany: Company;

const findStored = (id: string) => prisma.company.findUnique({ where: { id } });

beforeEach(async () => {
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;

  // The same name, so only the owner tells them apart.
  adasCompany = await createCompany(adaId, { name: "Acme", notes: "Ada's" });
  gracesCompany = await createCompany(graceId, {
    name: "Acme",
    notes: "Grace's",
  });
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

describe("a user's own companies", () => {
  it("can be listed, read, changed and deleted", async () => {
    expect(await listCompanies(adaId)).toEqual([adasCompany]);
    expect(await getCompany(adaId, adasCompany.id)).toEqual(adasCompany);

    expect(await updateCompany(adaId, adasCompany.id, { name: "New" })).toBe(
      true,
    );
    expect(await getCompany(adaId, adasCompany.id)).toMatchObject({
      name: "New",
      notes: "Ada's",
    });

    expect(await deleteCompany(adaId, adasCompany.id)).toBe("deleted");
    expect(await listCompanies(adaId)).toEqual([]);
    expect(await listCompanies(graceId)).toEqual([gracesCompany]);
  });

  it("are deleted with the user, and nobody else's are", async () => {
    await prisma.user.delete({ where: { id: adaId } });

    expect(await findStored(adasCompany.id)).toBeNull();
    expect(await findStored(gracesCompany.id)).toEqual(gracesCompany);
  });
});

describe.each([
  ["Ada", "Grace", () => ({ userId: adaId, other: gracesCompany })],
  ["Grace", "Ada", () => ({ userId: graceId, other: adasCompany })],
])("%s, knowing the ID of %s's company", (_user, _owner, getCase) => {
  it("does not see it in the list", async () => {
    const { userId, other } = getCase();
    const ids = (await listCompanies(userId)).map((company) => company.id);

    expect(ids).toHaveLength(1);
    expect(ids).not.toContain(other.id);
  });

  it("cannot read it", async () => {
    const { userId, other } = getCase();

    expect(await getCompany(userId, other.id)).toBeNull();
  });

  it("cannot change it", async () => {
    const { userId, other } = getCase();

    expect(await updateCompany(userId, other.id, { name: "Mine" })).toBe(false);
    expect(await findStored(other.id)).toEqual(other);
  });

  it("cannot delete it", async () => {
    const { userId, other } = getCase();

    expect(await deleteCompany(userId, other.id)).toBe("not-found");
    expect(await findStored(other.id)).toEqual(other);
  });

  it("gets the same answers as for an ID that does not exist", async () => {
    const { userId } = getCase();
    const id = randomUUID();

    expect(await getCompany(userId, id)).toBeNull();
    expect(await updateCompany(userId, id, { name: "Mine" })).toBe(false);
    expect(await deleteCompany(userId, id)).toBe("not-found");
  });
});

it("ignores an owner or ID in the input", async () => {
  const id = randomUUID();
  const input = { name: "Sneaky", id, userId: graceId };

  const created = await createCompany(adaId, input);
  expect(created.userId).toBe(adaId);
  expect(created.id).not.toBe(id);

  await updateCompany(adaId, adasCompany.id, input);
  expect(await findStored(adasCompany.id)).toMatchObject({
    name: "Sneaky",
    userId: adaId,
  });
  expect(await listCompanies(graceId)).toEqual([gracesCompany]);
});

describe("findMatchingCompany", () => {
  it("finds the user's own company, ignoring case and spaces", async () => {
    expect(await findMatchingCompany(adaId, " ACME ")).toMatchObject({
      id: adasCompany.id,
      name: "Acme",
    });
    expect(await findMatchingCompany(adaId, "Acme Labs")).toBeNull();
  });

  it("never finds another user's company", async () => {
    await createCompany(graceId, { name: "Globex" });

    expect(await findMatchingCompany(adaId, "Globex")).toBeNull();
  });

  it("when editing, finds a match only if the name changes to one", async () => {
    const globex = await createCompany(adaId, { name: "Globex" });
    expect(await findMatchingCompany(adaId, "globex", globex.id)).toBeNull();
    expect(await findMatchingCompany(adaId, "acme", globex.id)).toMatchObject({
      id: adasCompany.id,
    });

    // Already saved with the same name, so there is nothing new to warn about.
    const second = await createCompany(adaId, { name: "Acme" });
    expect(await findMatchingCompany(adaId, "Acme", second.id)).toBeNull();
  });
});

it("treats an ID that is not a UUID as one that does not exist", async () => {
  expect(await getCompany(adaId, "wrong")).toBeNull();
  expect(await updateCompany(adaId, "wrong", { name: "New" })).toBe(false);
  expect(await deleteCompany(adaId, "wrong")).toBe("not-found");
});
