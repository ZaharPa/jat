import type { InterviewOutcome, InterviewType } from "@/generated/prisma/enums";
import { INTERVIEW_TYPE_LABELS } from "@/lib/interviews/options";

/** Other is left out, because it says nothing about what will be asked. */
export type PracticeType = Exclude<InterviewType, "OTHER">;

export const PRACTICE_TYPE_LABELS: Record<PracticeType, string> = {
  PHONE_SCREEN: INTERVIEW_TYPE_LABELS.PHONE_SCREEN,
  TECHNICAL: INTERVIEW_TYPE_LABELS.TECHNICAL,
  BEHAVIORAL: INTERVIEW_TYPE_LABELS.BEHAVIORAL,
  FINAL: INTERVIEW_TYPE_LABELS.FINAL,
};

export const PRACTICE_TYPES = Object.keys(PRACTICE_TYPE_LABELS) as PracticeType[];

export const isPracticeType = (value: string): value is PracticeType =>
  Object.hasOwn(PRACTICE_TYPE_LABELS, value);

type Interview = {
  type: InterviewType;
  scheduledAt: Date;
  outcome: InterviewOutcome;
};

/**
 * The type to show first: that of the next interview, or else one with saved
 * questions. With `savedOnly`, never a type without them.
 */
export function chooseFirstType(
  interviews: Interview[],
  savedTypes: PracticeType[],
  savedOnly: boolean,
  now = new Date(),
): PracticeType {
  const upcoming = interviews
    .filter(({ outcome, scheduledAt }) => outcome === "PENDING" && scheduledAt > now)
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
    .map(({ type }) => type)
    .filter(isPracticeType);
  const next = savedOnly
    ? upcoming.find((type) => savedTypes.includes(type))
    : upcoming[0];
  return next ?? savedTypes[0] ?? "PHONE_SCREEN";
}
