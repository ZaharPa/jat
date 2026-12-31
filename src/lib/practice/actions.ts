"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { createPracticeSet, deletePracticeSet } from "./practice-sets";

const CREATE_ERRORS = {
  "not-found": "Not saved. This application no longer exists.",
  archived:
    "Not saved. This application is archived. Restore it to change it.",
  "no-type": "Choose a type of interview from the list.",
  "no-job-text":
    "Add the job description, main responsibilities or main requirements first.",
};

/** Has AI write practice questions, which replace the earlier ones of the type. */
export async function writePracticeQuestions(
  applicationId: string,
  type: string,
): Promise<{ error?: string }> {
  const user = await requireUser();

  const result = await createPracticeSet(user.id, applicationId, type);
  if (typeof result === "object") return result;
  if (result !== "saved") return { error: CREATE_ERRORS[result] };

  revalidatePath("/applications/[id]", "page");
  return {};
}

/** Deletes a set of questions. One that is already gone needs no error. */
export async function removePracticeSet(id: string): Promise<{ error?: string }> {
  const user = await requireUser();

  if ((await deletePracticeSet(user.id, id)) === "archived") {
    return {
      error:
        "Not deleted. This application is archived. Restore it to change it.",
    };
  }
  revalidatePath("/applications/[id]", "page");
  return {};
}
