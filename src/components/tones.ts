import type {
  ApplicationStatus,
  AssessmentStatus,
  InterviewOutcome,
} from "@/generated/prisma/enums";
import type { Activity } from "@/lib/dashboard/dashboard";
import type { ReminderSection } from "@/lib/reminders/sections";

/** A color in globals.css, used as data-tone. */
export type Tone =
  "yellow" | "blue" | "violet" | "green" | "red" | "grey" | "stone";

/** Every status has the same color everywhere. */
export const STATUS_TONES: Record<ApplicationStatus, Tone> = {
  SAVED: "stone",
  APPLIED: "blue",
  SCREENING: "violet",
  INTERVIEW: "yellow",
  OFFER: "green",
  REJECTED: "red",
  WITHDRAWN: "grey",
};

export const PAGE_TONES = {
  "/dashboard": "yellow",
  "/applications": "blue",
  "/reminders": "red",
  "/companies": "green",
  "/contacts": "violet",
  "/settings": "grey",
} as const satisfies Record<string, Tone>;

export const KIND_TONES: Record<Activity["kind"], Tone> = {
  interview: "yellow",
  assessment: "blue",
  reminder: "stone",
};

/** For the outcome of an interview and the result of an assessment. */
export const OUTCOME_TONES: Record<InterviewOutcome | AssessmentStatus, Tone> =
  {
    PENDING: "yellow",
    PASSED: "green",
    FAILED: "red",
    CANCELLED: "grey",
  };

export const REMINDER_TONES: Record<ReminderSection, Tone> = {
  upcoming: "yellow",
  overdue: "red",
  "no-deadline": "stone",
  completed: "green",
};
