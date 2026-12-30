"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { analyzeJob, deleteJobAnalysis } from "./job-analysis";

/** Asks AI for a summary of the job description and saves it. */
export async function summarizeJob(
  applicationId: string,
): Promise<{ error?: string }> {
  const user = await requireUser();

  const result = await analyzeJob(user.id, applicationId);
  if (!result.error) revalidatePath("/applications/[id]", "page");
  return result;
}

/** Deletes the summary. One that is already gone needs no error. */
export async function removeJobAnalysis(
  applicationId: string,
): Promise<{ error?: string }> {
  const user = await requireUser();

  if ((await deleteJobAnalysis(user.id, applicationId)) === "archived") {
    return {
      error:
        "Not deleted. This application is archived. Restore it to change it.",
    };
  }
  revalidatePath("/applications/[id]", "page");
  return {};
}
