import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import {
  createApplication,
  setArchived,
} from "@/lib/applications/applications";
import {
  addPastEvent,
  changeStatus,
  listStatusHistory,
  setMistake,
} from "@/lib/applications/status-history";
import type { Period } from "@/lib/dashboard/period";
import { getStatistics } from "@/lib/dashboard/statistics";
import { prisma } from "@/lib/prisma";

const now = new Date("2026-07-20T10:00:00Z");
const day = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(now.getTime() + days * day);

let adaId: string;
let graceId: string;

const add = async (
  status: ApplicationStatus,
  appliedOn: string | null = "2026-07-10",
  userId = adaId,
) =>
  (await createApplication(userId, {
    company: { newName: "Acme" },
    jobTitle: "Developer",
    status,
    appliedOn: appliedOn ? new Date(appliedOn) : null,
  }))!.id;

const addInterview = (
  applicationId: string,
  scheduledAt: Date,
  outcome: "PENDING" | "PASSED" | "FAILED" | "CANCELLED" = "PENDING",
) =>
  prisma.interview.create({
    data: { applicationId, type: "TECHNICAL", scheduledAt, outcome },
  });

const get = (
  period: Period = "30",
  more: { userId?: string; now?: Date; timezone?: string | null } = {},
) =>
  getStatistics(more.userId ?? adaId, {
    period,
    now: more.now ?? now,
    timezone: more.timezone === undefined ? "UTC" : more.timezone,
  });

beforeEach(async () => {
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

describe("submitted applications and responses", () => {
  it("counts each current status by what it proves", async () => {
    for (const status of [
      "SAVED",
      "APPLIED",
      "SCREENING",
      "INTERVIEW",
      "OFFER",
      "REJECTED",
      "WITHDRAWN",
    ] as const) {
      await add(status);
    }
    expect(await get()).toEqual({ submitted: 5, responses: 4, interviews: 0 });
  });

  it("counts an application once for what its history proves", async () => {
    const withdrawn = await add("APPLIED");
    await changeStatus(adaId, withdrawn, { status: "SCREENING" });
    await changeStatus(adaId, withdrawn, { status: "INTERVIEW" });
    await changeStatus(adaId, withdrawn, { status: "WITHDRAWN" });
    const saved = await add("SAVED");
    await addPastEvent(adaId, saved, {
      previousStatus: null,
      newStatus: "APPLIED",
      changedAt: inDays(-5),
    });
    expect(await get()).toMatchObject({ submitted: 2, responses: 1 });
  });

  it("ignores history marked as a mistake", async () => {
    const id = await add("SAVED");
    await changeStatus(adaId, id, { status: "REJECTED" });
    await changeStatus(adaId, id, { status: "SAVED" });
    expect(await get()).toMatchObject({ submitted: 1, responses: 1 });

    const entry = (await listStatusHistory(adaId, id)).find(
      ({ newStatus }) => newStatus === "REJECTED",
    )!;
    await setMistake(adaId, entry.id, true);
    expect(await get()).toMatchObject({ submitted: 0, responses: 0 });
  });

  it("goes by the application date and ignores missing and future ones", async () => {
    for (const date of [
      "2026-07-21",
      "2026-07-20",
      "2026-07-13",
      "2026-07-12",
      "2026-06-20",
      "2026-06-19",
      "2026-04-21",
      "2026-04-20",
      null,
    ]) {
      await add("APPLIED", date);
    }
    expect((await get("7")).submitted).toBe(2);
    expect((await get("30")).submitted).toBe(4);
    expect((await get("90")).submitted).toBe(6);
    expect((await get("all")).submitted).toBe(7);
  });

  it("uses the day in the user's timezone", async () => {
    // Already July 21 in Kyiv.
    const lateEvening = { now: new Date("2026-07-20T22:30:00Z") };
    await add("APPLIED", "2026-07-21");
    await add("REJECTED", "2026-07-13");
    const count = async (timezone: string | null) =>
      (await get("7", { ...lateEvening, timezone })).submitted;

    expect(await count("Europe/Kyiv")).toBe(1);
    expect(await count("America/New_York")).toBe(1);
    expect((await get("7", { ...lateEvening, timezone: "Europe/Kyiv" })).responses).toBe(0);
    expect((await get("7", { ...lateEvening, timezone: "America/New_York" })).responses).toBe(1);
    // Unknown: today could be either day.
    expect(await count(null)).toBe(2);
  });
});

describe("interviews held", () => {
  it("counts interviews of the period that have started and were not cancelled", async () => {
    const id = await add("SAVED", null);
    await addInterview(id, now);
    await addInterview(id, inDays(-7), "PASSED");
    await addInterview(id, new Date(inDays(-7).getTime() - 1), "FAILED");
    await addInterview(id, inDays(-400));
    await addInterview(id, inDays(-1), "CANCELLED");
    await addInterview(id, new Date(now.getTime() + 1));

    expect(await get("7")).toEqual({ submitted: 0, responses: 0, interviews: 2 });
    expect((await get("30")).interviews).toBe(3);
    expect((await get("all")).interviews).toBe(4);
  });
});

it("includes archived applications and leaves out other users' data", async () => {
  const id = await add("OFFER");
  await addInterview(id, inDays(-1));
  await setArchived(adaId, id, true);
  const gracesId = await add("APPLIED", "2026-07-11", graceId);
  await addInterview(gracesId, inDays(-1));
  await addInterview(gracesId, inDays(-2));

  expect(await get("all")).toEqual({ submitted: 1, responses: 1, interviews: 1 });
  expect(await get("all", { userId: graceId })).toEqual({
    submitted: 1,
    responses: 0,
    interviews: 2,
  });
});
