import { createHash } from "node:crypto";
import { askAi } from "@/lib/ai/ai";
import { getApplication, lockApplication } from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/validation/uuid";
import { getJobAnalysisPrompt, parseJobAnalysis } from "./prompt";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

const hash = (text: string) => createHash("sha256").update(text).digest("hex");

/** Returns null if there is none, or the user has no such application. */
export async function getJobAnalysis(userId: string, applicationId: string) {
  if (!isUuid(applicationId)) return null;
  const found = await prisma.jobAnalysis.findFirst({
    where: { applicationId, application: { userId } },
    include: { application: { select: { jobDescription: true } } },
  });
  if (!found) return null;

  const { summary, requirements, createdAt, descriptionHash } = found;
  return {
    summary,
    requirements,
    createdAt,
    /** Whether the job description was changed or removed since. */
    isOutdated: hash(found.application.jobDescription ?? "") !== descriptionHash,
  };
}

const NOT_FOUND = "Not saved. This application no longer exists.";
const ARCHIVED =
  "Not saved. This application is archived. Restore it to change it.";

/**
 * Has AI summarize the application's saved job description, and saves the result
 * in place of an earlier one. If anything fails, the earlier one stays. Returns a
 * message to show if it was not saved.
 */
export async function analyzeJob(
  userId: string,
  applicationId: string,
): Promise<{ error?: string }> {
  const application = await getApplication(userId, applicationId);
  if (!application) return { error: NOT_FOUND };
  // Checked before asking too, so no request is wasted.
  if (application.archivedAt) return { error: ARCHIVED };
  const { jobDescription } = application;
  if (!jobDescription) return { error: "Add a job description first." };

  const { answer, error } = await askAi(
    userId,
    getJobAnalysisPrompt(jobDescription),
    parseJobAnalysis,
  );
  if (!answer) return { error };
  const { summary, requirements } = answer;
  if (summary === null) {
    return { error: "The AI found no job to summarize in this job description." };
  }

  // The application is locked only now, because the answer can take a while.
  return prisma.$transaction(async (tx) => {
    const current = await lockApplication(tx, userId, applicationId);
    if (!current) return { error: NOT_FOUND };
    if (current.isArchived) return { error: ARCHIVED };

    const data = {
      summary,
      requirements,
      // Of the text that was sent, which may have changed while waiting.
      descriptionHash: hash(jobDescription),
      createdAt: new Date(),
    };
    await tx.jobAnalysis.upsert({
      where: { applicationId },
      create: { applicationId, ...data },
      update: data,
    });
    return {};
  });
}

export async function deleteJobAnalysis(
  userId: string,
  applicationId: string,
): Promise<"deleted" | "not-found" | "archived"> {
  if (!isUuid(applicationId)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const application = await lockApplication(tx, userId, applicationId);
    if (!application) return "not-found";
    if (application.isArchived) return "archived";

    const { count } = await tx.jobAnalysis.deleteMany({
      where: { applicationId },
    });
    return count > 0 ? "deleted" : "not-found";
  });
}
