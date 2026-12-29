import type { AssessmentStatus, AssessmentType } from "@/generated/prisma/enums";

// The choices in the assessment form, in the order they are shown.

export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  CODING_TEST: "Coding test",
  TAKE_HOME: "Take-home",
  APTITUDE_TEST: "Aptitude test",
  OTHER: "Other",
};

export const ASSESSMENT_STATUS_LABELS: Record<AssessmentStatus, string> = {
  PENDING: "Pending",
  PASSED: "Passed",
  FAILED: "Failed",
};
