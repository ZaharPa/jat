import type { InterviewOutcome, InterviewType } from "@/generated/prisma/enums";

// The choices in the interview form, in the order they are shown.

export const INTERVIEW_TYPE_LABELS: Record<InterviewType, string> = {
  PHONE_SCREEN: "Phone screen",
  TECHNICAL: "Technical",
  BEHAVIORAL: "Behavioral",
  FINAL: "Final",
  OTHER: "Other",
};

export const OUTCOME_LABELS: Record<InterviewOutcome, string> = {
  PENDING: "Pending",
  PASSED: "Passed",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};
