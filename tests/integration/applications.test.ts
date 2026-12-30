import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type {
  ApplicationDetails,
  ApplicationInput,
} from "@/lib/applications/application-input";
import {
  DEFAULT_QUERY,
  type ApplicationQuery,
} from "@/lib/applications/application-query";
import {
  createApplication,
  deleteApplication,
  getApplication,
  listApplications,
  PAGE_SIZE,
  setArchived,
  updateApplication,
} from "@/lib/applications/applications";
import {
  countCompanyLinks,
  createCompany,
  deleteCompany,
  listCompanies,
} from "@/lib/companies/companies";
import { prisma } from "@/lib/prisma";

let adaId: string;
let graceId: string;
let adasCompanyId: string;
let gracesCompanyId: string;

const input = (values: Partial<ApplicationInput> = {}): ApplicationInput => ({
  company: { id: adasCompanyId },
  jobTitle: "Developer",
  status: "SAVED",
  ...values,
});

const findStored = (id: string) =>
  prisma.application.findUniqueOrThrow({
    where: { id },
    include: { statusHistory: true },
  });

async function expectNothingSaved() {
  expect(await prisma.application.count()).toBe(0);
  expect(await prisma.statusHistory.count()).toBe(0);
  expect(await prisma.company.count()).toBe(2);
}

beforeEach(async () => {
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
  adasCompanyId = (await createCompany(adaId, { name: "Acme" })).id;
  gracesCompanyId = (await createCompany(graceId, { name: "Globex" })).id;
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

describe("createApplication", () => {
  it("saves every field and the first history entry", async () => {
    const fields = {
      jobTitle: "Developer",
      status: "INTERVIEW",
      jobUrl: "https://acme.com/jobs/1",
      jobDescription: "Write code",
      responsibilities: "- Build apps",
      requirements: "- React",
      location: "Kyiv",
      workArrangement: "HYBRID",
      employmentType: "FULL_TIME",
      salaryCurrency: "EUR",
      salaryPeriod: "MONTH",
      appliedOn: new Date("2026-12-20"),
    } as const;
    const created = await createApplication(
      adaId,
      input({ ...fields, salaryMin: "1500.5", salaryMax: "9999999999.99" }),
    );

    const stored = await findStored(created!.id);
    expect(stored).toMatchObject({
      ...fields,
      userId: adaId,
      companyId: adasCompanyId,
    });
    expect(stored.salaryMin?.toString()).toBe("1500.5");
    expect(stored.salaryMax?.toString()).toBe("9999999999.99");

    expect(stored.statusHistory).toHaveLength(1);
    const [entry] = stored.statusHistory;
    expect(entry).toMatchObject({
      previousStatus: null,
      newStatus: "INTERVIEW",
    });
    expect(entry.changedAt).toEqual(entry.recordedAt);
  });

  it("creates a new company together with the application", async () => {
    const created = await createApplication(
      adaId,
      input({ company: { newName: "Initech" } }),
    );

    const names = (await listCompanies(adaId)).map(({ name }) => name);
    expect(names).toEqual(["Acme", "Initech"]);
    expect((await listApplications(adaId)).applications).toMatchObject([
      { id: created!.id, company: { name: "Initech" } },
    ]);
  });

  it("allows the same company and job title twice", async () => {
    await createApplication(adaId, input());
    await createApplication(adaId, input());

    expect((await listApplications(adaId)).total).toBe(2);
  });

  it("saves nothing, not even the new company, if the application fails", async () => {
    const broken = input({
      company: { newName: "Initech" },
      // More digits than the database accepts.
      salaryMin: "99999999999999",
    });

    await expect(createApplication(adaId, broken)).rejects.toThrow();
    await expectNothingSaved();
  });

  it("refuses another user's company like one that does not exist", async () => {
    for (const id of [gracesCompanyId, randomUUID(), "wrong"]) {
      expect(await createApplication(adaId, input({ company: { id } }))).toBeNull();
    }
    await expectNothingSaved();
  });

  it("ignores an owner or ID in the input", async () => {
    const id = randomUUID();
    const sneaky = { ...input(), id, userId: graceId, companyId: gracesCompanyId };

    const created = await createApplication(adaId, sneaky);
    expect(created).toMatchObject({ userId: adaId, companyId: adasCompanyId });
    expect(created!.id).not.toBe(id);
  });
});

describe("updateApplication", () => {
  const details = (
    values: Partial<ApplicationDetails> = {},
  ): ApplicationDetails => ({
    company: { id: adasCompanyId },
    jobTitle: "Developer",
    ...values,
  });
  let id: string;

  beforeEach(async () => {
    const created = await createApplication(
      adaId,
      input({ status: "INTERVIEW", location: "Kyiv", salaryMin: "1" }),
    );
    id = created!.id;
  });

  it("adds, changes and clears fields, and leaves the status alone", async () => {
    const before = await findStored(id);
    const fields = {
      jobTitle: "Senior developer",
      jobUrl: "https://acme.com/jobs/1",
      jobDescription: "Write code",
      responsibilities: "- Build apps",
      requirements: "- React",
      location: null,
      workArrangement: "REMOTE",
      employmentType: "CONTRACT",
      salaryMin: null,
      salaryCurrency: "EUR",
      salaryPeriod: "YEAR",
      appliedOn: new Date("2026-12-20"),
    } as const;
    const result = await updateApplication(
      adaId,
      id,
      details({ ...fields, salaryMax: "2000.5" }),
    );

    expect(result).toBe("updated");
    const after = await getApplication(adaId, id);
    expect(after).toMatchObject({
      ...fields,
      status: "INTERVIEW",
      company: { name: "Acme" },
    });
    expect(after!.salaryMax?.toString()).toBe("2000.5");
    expect((await findStored(id)).statusHistory).toEqual(before.statusHistory);
  });

  it("moves the application to a new company", async () => {
    const company = { newName: "Initech" };

    expect(await updateApplication(adaId, id, details({ company }))).toBe(
      "updated",
    );
    expect(await getApplication(adaId, id)).toMatchObject({
      company: { name: "Initech" },
    });
    expect(await deleteCompany(adaId, adasCompanyId)).toBe("deleted");
  });

  it("refuses another user's company like one that does not exist", async () => {
    const before = await findStored(id);

    for (const companyId of [gracesCompanyId, randomUUID(), "wrong"]) {
      const company = { id: companyId };
      expect(await updateApplication(adaId, id, details({ company }))).toBe(
        "no-company",
      );
    }
    expect(await findStored(id)).toEqual(before);
  });

  it("hides another user's application like one that does not exist", async () => {
    const before = await findStored(id);

    for (const hidden of [id, randomUUID(), "wrong"]) {
      expect(await getApplication(graceId, hidden)).toBeNull();
      for (const company of [{ id: gracesCompanyId }, { newName: "Initech" }]) {
        expect(
          await updateApplication(graceId, hidden, details({ company })),
        ).toBe("not-found");
      }
    }
    expect(await findStored(id)).toEqual(before);
    // The new company was not kept either.
    expect(await listCompanies(graceId)).toHaveLength(1);
  });

  it("ignores a status, owner or ID in the input", async () => {
    const sneaky = {
      ...details(),
      id: randomUUID(),
      userId: graceId,
      companyId: gracesCompanyId,
      status: "OFFER",
    };

    expect(await updateApplication(adaId, id, sneaky)).toBe("updated");
    expect(await findStored(id)).toMatchObject({
      userId: adaId,
      companyId: adasCompanyId,
      status: "INTERVIEW",
    });
  });
});

it("the database itself refuses a link to another user's company", async () => {
  await expect(
    prisma.application.create({
      data: { userId: adaId, companyId: gracesCompanyId, jobTitle: "Developer" },
    }),
  ).rejects.toMatchObject({ code: "P2003" });
});

it("each user lists only their own applications, newest first", async () => {
  const first = await createApplication(adaId, input());
  const second = await createApplication(adaId, input());
  await prisma.application.update({
    where: { id: first!.id },
    data: { createdAt: new Date("2026-01-01") },
  });
  const graces = await createApplication(
    graceId,
    input({ company: { id: gracesCompanyId } }),
  );

  const listIds = async (userId: string) =>
    (await listApplications(userId)).applications.map(({ id }) => id);
  expect(await listIds(adaId)).toEqual([second!.id, first!.id]);
  expect(await listIds(graceId)).toEqual([graces!.id]);
});

describe("listApplications", () => {
  const list = (userId: string, query: Partial<ApplicationQuery>) =>
    listApplications(userId, { ...DEFAULT_QUERY, ...query });
  const listTitles = async (query: Partial<ApplicationQuery>) =>
    (await list(adaId, query)).applications.map(({ jobTitle }) => jobTitle);

  describe("with a few applications", () => {
    beforeEach(async () => {
      const add = (jobTitle: string, values: Partial<ApplicationInput>) =>
        createApplication(adaId, input({ jobTitle, ...values }));
      await add("backend Developer", {
        status: "APPLIED",
        workArrangement: "REMOTE",
        employmentType: "FULL_TIME",
        appliedOn: new Date("2026-12-10"),
      });
      await add("Designer", {
        company: { newName: "Zeta 100%" },
        status: "APPLIED",
        workArrangement: "HYBRID",
        appliedOn: new Date("2026-12-20"),
      });
      await add("Розробник C_1", {
        company: { newName: "beta\\co" },
        employmentType: "FULL_TIME",
      });
      await createApplication(
        graceId,
        input({ company: { id: gracesCompanyId }, status: "APPLIED" }),
      );
    });

    it("searches the job title and company, ignoring case", async () => {
      expect(await listTitles({ search: "DEVELOP" })).toEqual([
        "backend Developer",
      ]);
      expect(await listTitles({ search: "zeta" })).toEqual(["Designer"]);
      expect(await listTitles({ search: "РОЗРОБ" })).toEqual(["Розробник C_1"]);
      expect(await listTitles({ search: "nothing" })).toEqual([]);
    });

    it("needs every word, in any order and in either field", async () => {
      expect(await listTitles({ search: "acme  back" })).toEqual([
        "backend Developer",
      ]);
      expect(await listTitles({ search: "zeta back" })).toEqual([]);
    });

    it("takes %, _ and \\ as plain characters", async () => {
      expect(await listTitles({ search: "%" })).toEqual(["Designer"]);
      expect(await listTitles({ search: "_" })).toEqual(["Розробник C_1"]);
      expect(await listTitles({ search: "\\" })).toEqual(["Розробник C_1"]);
    });

    it("combines the search and filters", async () => {
      expect(await listTitles({ status: "APPLIED" })).toHaveLength(2);
      expect(await listTitles({ workArrangement: "HYBRID" })).toEqual([
        "Designer",
      ]);
      expect(await listTitles({ employmentType: "FULL_TIME" })).toHaveLength(2);
      const both = { status: "APPLIED", employmentType: "FULL_TIME" } as const;
      expect(await listTitles(both)).toEqual(["backend Developer"]);
      expect(await listTitles({ ...both, search: "zeta" })).toEqual([]);
    });

    it("sorts, with missing application dates last", async () => {
      const [backend, designer, third] = [
        "backend Developer",
        "Designer",
        "Розробник C_1",
      ];
      const orders = {
        newest: [third, designer, backend],
        oldest: [backend, designer, third],
        "applied-newest": [designer, backend, third],
        "applied-oldest": [backend, designer, third],
        // Capital letters make no difference.
        title: [backend, designer, third],
        company: [backend, third, designer],
      } as const;
      for (const [sort, titles] of Object.entries(orders)) {
        expect(
          await listTitles({ sort: sort as keyof typeof orders }),
          sort,
        ).toEqual(titles);
      }
    });

    it("never finds another user's applications", async () => {
      expect(await list(adaId, { search: "globex" })).toMatchObject({
        applications: [],
        total: 0,
      });
      expect((await list(graceId, { status: "APPLIED" })).total).toBe(1);
    });
  });

  it("splits a long list into pages without gaps or repeats", async () => {
    // The same time for all, so only the ID can keep the order steady.
    const createdAt = new Date("2026-12-01");
    await prisma.application.createMany({
      data: Array.from({ length: PAGE_SIZE * 2 + 1 }, () => ({
        userId: adaId,
        companyId: adasCompanyId,
        jobTitle: "Developer",
        createdAt,
      })),
    });

    const ids = new Set<string>();
    for (const [page, size] of [[1, PAGE_SIZE], [2, PAGE_SIZE], [3, 1]]) {
      const result = await list(adaId, { page, sort: "title" });
      expect(result).toMatchObject({
        page,
        pageCount: 3,
        total: PAGE_SIZE * 2 + 1,
      });
      expect(result.applications).toHaveLength(size);
      for (const { id } of result.applications) ids.add(id);
    }
    expect(ids.size).toBe(PAGE_SIZE * 2 + 1);

    // Past the end.
    expect(await list(adaId, { page: 99 })).toMatchObject({ page: 3 });
    expect(await list(adaId, { page: 99, search: "nothing" })).toMatchObject({
      applications: [],
      page: 1,
      pageCount: 1,
    });
  });
});

describe("a company with applications", () => {
  it("cannot be deleted until they are gone", async () => {
    const created = await createApplication(adaId, input());

    expect(await countCompanyLinks(adaId, adasCompanyId)).toEqual({
      applications: 1,
      archived: 0,
      contacts: 0,
    });
    expect(await deleteCompany(adaId, adasCompanyId)).toBe("in-use");
    // Archiving it changes nothing for the company.
    await setArchived(adaId, created!.id, true);
    expect(await countCompanyLinks(adaId, adasCompanyId)).toEqual({
      applications: 1,
      archived: 1,
      contacts: 0,
    });
    expect(await deleteCompany(adaId, adasCompanyId)).toBe("in-use");
    expect(await listCompanies(adaId)).toHaveLength(1);

    await deleteApplication(adaId, created!.id);
    expect(await deleteCompany(adaId, adasCompanyId)).toBe("deleted");
  });

  it("tells another user nothing", async () => {
    await createApplication(adaId, input());

    expect(await countCompanyLinks(graceId, adasCompanyId)).toEqual({
      applications: 0,
      archived: 0,
      contacts: 0,
    });
    expect(await deleteCompany(graceId, adasCompanyId)).toBe("not-found");
  });

  it("is deleted with its user", async () => {
    await createApplication(adaId, input());
    await prisma.user.delete({ where: { id: adaId } });

    expect(await prisma.application.count()).toBe(0);
    expect(await prisma.company.count()).toBe(1);
  });
});
