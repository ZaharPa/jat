import type {
  ApplicationStatus,
  InterviewOutcome,
  InterviewType,
} from "@/generated/prisma/enums";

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

/**
 * Whether to offer changing the application's status to Interview after adding
 * an interview. Later statuses are up to date or say more than Interview does.
 */
export function suggestsInterviewStatus(
  status: ApplicationStatus,
  outcome: InterviewOutcome,
): boolean {
  return (
    (status === "SAVED" || status === "APPLIED") && outcome !== "CANCELLED"
  );
}
