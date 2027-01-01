import { randomUUID } from "node:crypto";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { FORMAT_VERSION } from "@/lib/export/format";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * What a demo starts with, in the format of "Download my data". All times are
 * relative to `now`, so a demo always has things to do this week. The companies
 * and people are made up.
 */
export function getSampleData(now: Date) {
  /** A whole hour (UTC) on a day before or, if negative, after today. */
  const at = (daysAgo: number, hour = 10) => {
    const day = new Date(now.getTime() - daysAgo * DAY_MS);
    day.setUTCHours(hour, 0, 0, 0);
    return day;
  };
  /** Like at(), but never in the future, for things that have happened. */
  const past = (daysAgo: number, hour?: number) =>
    new Date(Math.min(at(daysAgo, hour).getTime(), now.getTime()));
  const record = (daysAgo: number) => ({
    id: randomUUID(),
    createdAt: past(daysAgo),
    updatedAt: past(daysAgo),
  });
  /** Each status with how many days ago it was set, oldest first. */
  const history = (...steps: [ApplicationStatus, number][]) => ({
    status: steps[steps.length - 1][0],
    statusHistory: steps.map(([newStatus, daysAgo], index) => ({
      previousStatus: index > 0 ? steps[index - 1][0] : null,
      newStatus,
      changedAt: past(daysAgo),
      recordedAt: past(daysAgo),
    })),
  });
  const appliedOn = (daysAgo: number) =>
    past(daysAgo).toISOString().slice(0, 10);

  const company = (name: string, location: string, notes = "") => ({
    ...record(40),
    name,
    location,
    website: `https://${name.toLowerCase().replaceAll(" ", "-")}.example`,
    notes,
  });
  const brightleaf = company(
    "Brightleaf",
    "London",
    "Energy start-up, about 60 people. Engineers talk to customers every week.",
  );
  const harbor = company("Harbor Maps", "Bristol");
  const quill = company("Quill Health", "Manchester", "Uses TypeScript everywhere.");
  const tandem = company("Tandem Pay", "London");
  const orchard = company("Orchard Learning", "Edinburgh");
  const nimbus = company("Nimbus Freight", "Leeds");
  const papertrail = company("Papertrail Books", "Oxford");

  const contact = (fields: {
    name: string;
    companyId: string;
    jobTitle: string;
    email: string;
    notes?: string;
  }) => ({ ...record(20), ...fields });
  const maya = contact({
    name: "Maya Lindqvist",
    companyId: brightleaf.id,
    jobTitle: "Talent partner",
    email: "maya@brightleaf.example",
    notes: "Answers quickly. Prefers email to calls.",
  });
  const tom = contact({
    name: "Tom Okafor",
    companyId: brightleaf.id,
    jobTitle: "Engineering manager",
    email: "tom@brightleaf.example",
  });
  const priya = contact({
    name: "Priya Raman",
    companyId: quill.id,
    jobTitle: "Recruiter",
    email: "priya@quill-health.example",
  });

  const fullTime = {
    employmentType: "FULL_TIME",
    salaryCurrency: "GBP",
    salaryPeriod: "YEAR",
  };
  const frontend = {
    ...record(16),
    ...fullTime,
    ...history(["SAVED", 16], ["APPLIED", 15], ["SCREENING", 11], ["INTERVIEW", 6]),
    companyId: brightleaf.id,
    jobTitle: "Frontend developer",
    appliedOn: appliedOn(15),
    jobUrl: "https://brightleaf.example/jobs/frontend-developer",
    location: "London",
    workArrangement: "HYBRID",
    salaryMin: "48000",
    salaryMax: "56000",
    responsibilities:
      "Build the dashboard that shows customers their energy use\nImprove the speed of our web app\nWork with designers on new features",
    requirements:
      "Good knowledge of React and TypeScript\nExperience with automated tests\nCare for accessibility",
    jobDescription:
      "Brightleaf helps homes use less energy. We are looking for a frontend developer to build the dashboard that shows customers their energy use. You will improve the speed of our web app and work with designers on new features.\n\nYou have good knowledge of React and TypeScript, experience with automated tests, and care for accessibility.\n\nHybrid work in London, two days a week in the office.",
    contacts: [
      { contactId: maya.id, role: "Recruiter", createdAt: past(15) },
      { contactId: tom.id, role: "Interviewer", createdAt: past(6) },
    ],
    interviews: [
      {
        ...record(11),
        type: "PHONE_SCREEN",
        scheduledAt: at(8, 14),
        durationMinutes: 30,
        outcome: "PASSED",
      },
      {
        ...record(6),
        type: "TECHNICAL",
        scheduledAt: at(-2, 13),
        durationMinutes: 60,
        location: "https://meet.brightleaf.example/frontend",
        outcome: "PENDING",
      },
    ],
    notes: [
      {
        ...record(8),
        text: "The call went well. They asked why I want to work in energy.\n\n**Ask next time:** how the team plans its work.",
      },
      {
        ...record(5),
        text: "The technical interview is a small React task, shared on screen. **Practise explaining while I code.**",
      },
    ],
    practiceSets: [
      {
        type: "TECHNICAL",
        createdAt: past(4),
        questions: [
          {
            question: "How would you find out why a React page is slow?",
            answerTips:
              "Measure first, for example with the browser's profiler. Then name common causes, such as needless renders or large files, and how you would check each one.",
            quote: "improve the speed of our web app",
          },
          {
            question: "How do you make a chart usable for someone who cannot see it?",
            answerTips:
              "Mention a text summary or a table with the same data, and testing with a keyboard and a screen reader.",
            quote: "care for accessibility",
          },
          {
            question: "What would you test in a new feature, and what would you not?",
            answerTips:
              "Explain the difference between unit and browser tests, and give an example from your own work.",
            quote: "experience with automated tests",
          },
        ],
      },
    ],
  };
  const fullStack = {
    ...record(13),
    ...fullTime,
    ...history(["APPLIED", 13], ["SCREENING", 5]),
    companyId: quill.id,
    jobTitle: "Full-stack developer",
    appliedOn: appliedOn(13),
    location: "Manchester",
    workArrangement: "REMOTE",
    salaryMin: "50000",
    salaryMax: "60000",
    requirements: "TypeScript\nPostgreSQL\nClear written English",
    contacts: [{ contactId: priya.id, role: "Recruiter", createdAt: past(5) }],
    assessments: [
      {
        ...record(5),
        type: "TAKE_HOME",
        deadline: at(-4, 17),
        status: "PENDING",
      },
    ],
    notes: [
      {
        ...record(4),
        text: "The take-home task should take about 3 hours. **Write a short README** for it.",
      },
    ],
  };
  const webEngineer = {
    ...record(30),
    ...fullTime,
    ...history(["APPLIED", 29], ["SCREENING", 24], ["INTERVIEW", 18], ["OFFER", 3]),
    companyId: orchard.id,
    jobTitle: "Web engineer",
    appliedOn: appliedOn(29),
    location: "Edinburgh",
    workArrangement: "REMOTE",
    salaryMin: "47000",
    salaryMax: "52000",
    interviews: [
      {
        ...record(18),
        type: "TECHNICAL",
        scheduledAt: at(14, 11),
        durationMinutes: 60,
        outcome: "PASSED",
      },
      {
        ...record(13),
        type: "FINAL",
        scheduledAt: at(7, 15),
        durationMinutes: 45,
        outcome: "PASSED",
      },
    ],
    notes: [
      {
        ...record(3),
        text: "They offered £50,000 and 28 days of holiday. **They need an answer next week.**",
      },
    ],
  };
  const applications = [
    frontend,
    fullStack,
    webEngineer,
    {
      ...record(7),
      ...fullTime,
      ...history(["SAVED", 7], ["APPLIED", 6]),
      companyId: harbor.id,
      jobTitle: "React developer",
      appliedOn: appliedOn(6),
      location: "Bristol",
      workArrangement: "HYBRID",
      salaryMin: "42000",
      salaryMax: "50000",
    },
    {
      ...record(3),
      ...fullTime,
      ...history(["APPLIED", 3]),
      companyId: tandem.id,
      jobTitle: "Junior software engineer",
      appliedOn: appliedOn(3),
      location: "London",
      workArrangement: "ON_SITE",
      salaryMin: "40000",
      salaryMax: "45000",
    },
    {
      ...record(2),
      ...history(["SAVED", 2]),
      companyId: nimbus.id,
      jobTitle: "Node.js developer",
      jobUrl: "https://nimbus-freight.example/careers/nodejs",
      location: "Leeds",
      workArrangement: "REMOTE",
      employmentType: "CONTRACT",
      salaryMin: "350",
      salaryCurrency: "GBP",
      salaryPeriod: "DAY",
    },
    {
      ...record(1),
      ...history(["SAVED", 1]),
      companyId: brightleaf.id,
      jobTitle: "Design systems engineer",
      location: "London",
      workArrangement: "HYBRID",
      employmentType: "FULL_TIME",
    },
    {
      ...record(26),
      ...history(["APPLIED", 26], ["REJECTED", 19]),
      companyId: papertrail.id,
      jobTitle: "Web developer",
      appliedOn: appliedOn(26),
      location: "Oxford",
      workArrangement: "ON_SITE",
      employmentType: "PART_TIME",
      notes: [
        {
          ...record(19),
          text: "They wanted more experience with online shops.",
        },
      ],
    },
    {
      ...record(22),
      ...history(["APPLIED", 22], ["WITHDRAWN", 17]),
      companyId: tandem.id,
      jobTitle: "Support engineer",
      appliedOn: appliedOn(22),
      location: "London",
      workArrangement: "ON_SITE",
      employmentType: "FULL_TIME",
    },
    {
      ...record(38),
      ...history(["APPLIED", 38], ["REJECTED", 33]),
      archivedAt: past(32),
      companyId: nimbus.id,
      jobTitle: "Backend developer",
      appliedOn: appliedOn(38),
      location: "Leeds",
      workArrangement: "HYBRID",
      employmentType: "FULL_TIME",
    },
  ];

  const reminders = [
    {
      ...record(3),
      text: "Answer Orchard Learning about the offer",
      applicationId: webEngineer.id,
      dueAt: at(-3, 12),
    },
    {
      ...record(5),
      text: "Prepare questions for Tom",
      applicationId: frontend.id,
      dueAt: at(-1, 18),
    },
    {
      ...record(6),
      text: "Ask Priya about the team’s size",
      applicationId: fullStack.id,
      dueAt: at(1, 9),
    },
    { ...record(10), text: "Update my portfolio with the latest project" },
    {
      ...record(12),
      text: "Ask a former colleague for a reference",
      dueAt: at(9, 12),
      completedAt: past(10),
    },
  ];

  return {
    formatVersion: FORMAT_VERSION,
    companies: [brightleaf, harbor, quill, tandem, orchard, nimbus, papertrail],
    contacts: [maya, tom, priya],
    applications,
    reminders,
  };
}
