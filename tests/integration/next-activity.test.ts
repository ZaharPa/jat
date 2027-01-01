import { afterAll, beforeEach, expect, it } from "vitest";
import {
  createApplication,
  setArchived,
} from "@/lib/applications/applications";
import { listNextActivities } from "@/lib/applications/next-activity";
import { prisma } from "@/lib/prisma";

const now = new Date("2026-07-20T10:00:00Z");
const inDays = (days: number) =>
  new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

let adaId: string;
let graceId: string;

const add = async (userId: string) =>
  (await createApplication(userId, {
    company: { newName: "Acme" },
    jobTitle: "Developer",
    status: "SAVED",
  }))!.id;
const addInterview = (
  applicationId: string,
  scheduledAt: Date,
  outcome: "PENDING" | "CANCELLED" = "PENDING",
) =>
  prisma.interview.create({
    data: { applicationId, type: "TECHNICAL", scheduledAt, outcome },
  });
const addAssessment = (
  applicationId: string,
  deadline: Date | null,
  status: "PENDING" | "PASSED" = "PENDING",
) =>
  prisma.assessment.create({
    data: {
      applicationId,
      type: "OTHER",
      typeDescription: "Logic puzzle",
      deadline,
      status,
    },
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

it("finds the earliest thing still to come for each application", async () => {
  const first = await add(adaId);
  await addInterview(first, inDays(-1));
  await addInterview(first, inDays(1), "CANCELLED");
  await addAssessment(first, inDays(2), "PASSED");
  await addInterview(first, inDays(9));
  await addAssessment(first, inDays(20));

  const second = await add(adaId);
  await addInterview(second, inDays(5));
  await addAssessment(second, inDays(4));
  await addAssessment(second, null);

  const withoutAny = await add(adaId);
  const next = await listNextActivities(
    adaId,
    [first, second, withoutAny],
    now,
  );
  expect(Object.fromEntries(next)).toEqual({
    [first]: { kind: "interview", title: "Technical", at: inDays(9) },
    [second]: {
      kind: "assessment",
      title: "Other: Logic puzzle",
      at: inDays(4),
    },
  });
});

it("leaves out archived, other and another user's applications", async () => {
  const archived = await add(adaId);
  await addInterview(archived, inDays(1));
  await setArchived(adaId, archived, true);
  const notAsked = await add(adaId);
  await addInterview(notAsked, inDays(1));
  const graces = await add(graceId);
  await addInterview(graces, inDays(1));
  await addAssessment(graces, inDays(1));

  expect((await listNextActivities(adaId, [archived, graces], now)).size).toBe(
    0,
  );
  expect((await listNextActivities(graceId, [graces], now)).size).toBe(1);
});
