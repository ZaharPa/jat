import { afterAll, beforeEach, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { savePreferredView } from "@/lib/settings/save-preferred-view";
import { saveTimezone } from "@/lib/settings/save-timezone";

let adaId: string;
let graceId: string;

const getTimezone = async (id: string) =>
  (await prisma.user.findUniqueOrThrow({ where: { id } })).timezone;

beforeEach(async () => {
  await prisma.user.deleteMany();
  const create = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await create("ada")).id;
  graceId = (await create("grace")).id;
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

it("saves and clears the timezone of that user only", async () => {
  await saveTimezone(graceId, "Asia/Tokyo");

  expect(await saveTimezone(adaId, "Europe/Kyiv")).toBe(true);
  expect(await getTimezone(adaId)).toBe("Europe/Kyiv");

  expect(await saveTimezone(adaId, "")).toBe(true);
  expect(await getTimezone(adaId)).toBeNull();
  expect(await getTimezone(graceId)).toBe("Asia/Tokyo");
});

it.each(["Mars/Base", "+02:00", "europe/kyiv"])(
  "refuses %s and keeps the saved timezone",
  async (value) => {
    await saveTimezone(adaId, "Europe/Kyiv");

    expect(await saveTimezone(adaId, value)).toBe(false);
    expect(await getTimezone(adaId)).toBe("Europe/Kyiv");
  },
);

it("saves the preferred view of that user only, and refuses others", async () => {
  const getView = async (id: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { id } })).preferredView;
  expect(await getView(adaId)).toBe("TABLE");

  expect(await savePreferredView(adaId, "KANBAN")).toBe(true);
  for (const value of ["kanban", "toString", "", null]) {
    expect(await savePreferredView(adaId, value)).toBe(false);
  }
  expect(await getView(adaId)).toBe("KANBAN");
  expect(await getView(graceId)).toBe("TABLE");
});
