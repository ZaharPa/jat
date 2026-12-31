import { prisma } from "@/lib/prisma";

/** Creates a user with one record of every kind, with every field filled in. */
export async function createFullWorkspace(name: string) {
  const at = new Date("2026-03-01T10:00:00.000Z");
  const { id: userId } = await prisma.user.create({
    data: {
      name,
      email: `${name}@example.com`,
      timezone: "Europe/Kyiv",
      preferredView: "KANBAN",
      accounts: {
        create: { accountId: name, providerId: "credential", password: "secret-hash" },
      },
      sessions: {
        create: { token: `secret-token-${name}`, userAgent: "secret-browser", expiresAt: at },
      },
      aiRequests: { create: {} },
      openedLinks: { create: {} },
    },
  });
  const company = await prisma.company.create({
    data: {
      userId,
      name: `${name}'s company`,
      website: "https://example.com/",
      location: "Kyiv",
      notes: "Їжак 🦔",
    },
  });
  const contact = await prisma.contact.create({
    data: {
      userId,
      companyId: company.id,
      name: `${name}'s contact`,
      jobTitle: "Recruiter",
      email: "contact@example.com",
      phone: "+380 44 123 4567",
      linkedinUrl: "https://linkedin.com/in/contact",
      notes: "Met online",
    },
  });
  const application = await prisma.application.create({
    data: {
      userId,
      companyId: company.id,
      jobTitle: `${name}'s job`,
      status: "INTERVIEW",
      jobUrl: "https://example.com/job",
      jobDescription: "Line 1\nLine \"2\"",
      responsibilities: "Build",
      requirements: "TypeScript",
      location: "Remote",
      workArrangement: "REMOTE",
      employmentType: "FULL_TIME",
      salaryMin: "1234.50",
      salaryMax: "9999999999.99",
      salaryCurrency: "EUR",
      salaryPeriod: "MONTH",
      appliedOn: new Date("2026-02-28"),
      archivedAt: at,
      statusHistory: {
        create: {
          previousStatus: "SAVED",
          newStatus: "INTERVIEW",
          changedAt: at,
          markedMistakeAt: at,
        },
      },
      interviews: {
        create: {
          type: "OTHER",
          typeDescription: "Lunch",
          scheduledAt: at,
          durationMinutes: 45,
          location: "Cafe",
          outcome: "PASSED",
        },
      },
      practiceSets: {
        create: {
          type: "TECHNICAL",
          questions: [{ question: "Why?", answerTips: "Because", quote: null }],
        },
      },
      assessments: {
        create: { type: "OTHER", typeDescription: "Quiz", deadline: at, status: "PASSED" },
      },
      notes: { create: { text: "**Bold** note" } },
      contacts: { create: { contactId: contact.id, role: "Recruiter" } },
    },
  });
  await prisma.reminder.create({
    data: {
      userId,
      applicationId: application.id,
      text: `${name}'s reminder`,
      dueAt: at,
      completedAt: at,
    },
  });
  return userId;
}
