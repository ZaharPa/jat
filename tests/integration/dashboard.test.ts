import { afterAll, beforeEach, expect, it } from "vitest";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import {
  createApplication,
  setArchived,
} from "@/lib/applications/applications";
import {
  countApplications,
  listOverdueReminders,
  listUpcomingActivities,
} from "@/lib/dashboard/dashboard";
import { prisma } from "@/lib/prisma";

const now = new Date("2026-07-20T10:00:00Z");
const day = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(now.getTime() + days * day);

let adaId: string;
let graceId: string;

const add = async (userId: string, status: ApplicationStatus = "SAVED") =>
  (await createApplication(userId, {
    company: { newName: "Acme" },
    jobTitle: "Developer",
    status,
  }))!.id;

const addInterview = (
  applicationId: string,
  scheduledAt: Date,
  outcome: "PENDING" | "PASSED" | "FAILED" | "CANCELLED" = "PENDING",
) =>
  prisma.interview.create({
    data: { applicationId, type: "TECHNICAL", scheduledAt, outcome },
  });
const addAssessment = (
  applicationId: string,
  deadline: Date | null,
  status: "PENDING" | "PASSED" | "FAILED" = "PENDING",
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
const addReminder = (
  userId: string,
  text: string,
  dueAt: Date | null,
  more: { applicationId?: string; completedAt?: Date } = {},
) => prisma.reminder.create({ data: { userId, text, dueAt, ...more } });

const listTitles = async (userId: string) =>
  (await listUpcomingActivities(userId, now)).map(({ title }) => title);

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

it("counts applications by status and in total, archived ones only in the lifetime", async () => {
  // How many of each status are current and how many are archived.
  const amounts: [ApplicationStatus, number, number][] = [
    ["SAVED", 2, 1],
    ["APPLIED", 3, 0],
    ["SCREENING", 1, 1],
    ["INTERVIEW", 1, 0],
    ["OFFER", 1, 0],
    ["REJECTED", 2, 2],
    ["WITHDRAWN", 0, 1],
  ];
  for (const [status, current, archived] of amounts) {
    for (let i = 0; i < current + archived; i++) {
      const id = await add(adaId, status);
      if (i >= current) await setArchived(adaId, id, true);
    }
  }
  await add(graceId, "APPLIED");

  expect(await countApplications(adaId)).toEqual({
    byStatus: amounts.map(([status, count]) => ({ status, count })),
    unarchived: 10,
    ongoing: 8,
    lifetime: 15,
  });
  expect(await countApplications(graceId)).toMatchObject({
    unarchived: 1,
    ongoing: 1,
    lifetime: 1,
  });
});

it("counts nothing for a new user", async () => {
  const counts = await countApplications(adaId);
  expect(counts).toMatchObject({ unarchived: 0, ongoing: 0, lifetime: 0 });
  expect(counts.byStatus).toHaveLength(7);
});

it("lists interviews, assessments and reminders together, the earliest first", async () => {
  const applicationId = await add(adaId);
  await addReminder(adaId, "Call Anna", inDays(3));
  await addReminder(adaId, "Send portfolio", inDays(1), { applicationId });
  await addAssessment(applicationId, inDays(2));
  await addInterview(applicationId, inDays(4));

  const application = {
    id: applicationId,
    jobTitle: "Developer",
    company: { name: "Acme" },
  };
  expect(await listUpcomingActivities(adaId, now)).toMatchObject([
    { kind: "reminder", title: "Send portfolio", at: inDays(1), application },
    { kind: "assessment", title: "Other: Logic puzzle", application },
    { kind: "reminder", title: "Call Anna", application: null },
    { kind: "interview", title: "Technical", at: inDays(4), application },
  ]);
});

it("covers the next 7 days only", async () => {
  const applicationId = await add(adaId);
  for (const at of [inDays(-1), now, new Date(inDays(7).getTime() + 1)]) {
    await addInterview(applicationId, at);
    await addAssessment(applicationId, at);
    await addReminder(adaId, "Outside", at);
  }
  await addAssessment(applicationId, null);
  await addReminder(adaId, "No deadline", null);
  expect(await listTitles(adaId)).toEqual([]);

  await addReminder(adaId, "First moment", new Date(now.getTime() + 1));
  await addReminder(adaId, "Last moment", inDays(7));
  expect(await listTitles(adaId)).toEqual(["First moment", "Last moment"]);
});

it("leaves out what is done or cancelled", async () => {
  const applicationId = await add(adaId);
  for (const outcome of ["PASSED", "FAILED", "CANCELLED"] as const) {
    await addInterview(applicationId, inDays(1), outcome);
  }
  await addAssessment(applicationId, inDays(1), "PASSED");
  await addAssessment(applicationId, inDays(1), "FAILED");
  await addReminder(adaId, "Done", inDays(1), { completedAt: now });

  expect(await listTitles(adaId)).toEqual([]);
});

it("leaves out archived applications and other users' activities", async () => {
  const applicationId = await add(adaId);
  await addInterview(applicationId, inDays(1));
  await addAssessment(applicationId, inDays(2));
  await addReminder(adaId, "Linked", inDays(3), { applicationId });
  await addReminder(adaId, "Independent", inDays(4));
  expect(await listTitles(adaId)).toHaveLength(4);
  expect(await listTitles(graceId)).toEqual([]);

  await setArchived(adaId, applicationId, true);
  expect(await listTitles(adaId)).toEqual(["Independent"]);
});

it("lists open reminders that became overdue in the last 7 days, the earliest first", async () => {
  const applicationId = await add(adaId);
  await addReminder(adaId, "Just now", now);
  await addReminder(adaId, "A week ago", inDays(-7), { applicationId });
  await addReminder(adaId, "Older", new Date(inDays(-7).getTime() - 1));
  await addReminder(adaId, "Upcoming", new Date(now.getTime() + 1));
  await addReminder(adaId, "Done", inDays(-1), { completedAt: now });
  await addReminder(adaId, "No deadline", null);
  await addReminder(graceId, "Grace's", inDays(-1));
  const listOverdue = async () =>
    (await listOverdueReminders(adaId, now)).map(({ title }) => title);

  expect(await listOverdue()).toEqual(["A week ago", "Just now"]);

  await setArchived(adaId, applicationId, true);
  expect(await listOverdue()).toEqual(["Just now"]);
});
