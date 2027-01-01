"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { isDemoUser } from "@/lib/demo/demo-user";
import { describeResult } from "./describe-result";
import { FILE_SIZE_MESSAGE, MAX_FILE_SIZE } from "./file-size";
import { importWorkspace } from "./import-workspace";
import { readFile } from "./read-file";

export type ImportFormState = { error?: string; message?: string };

/** Adds what is missing from a file that "Download my data" made. */
export async function importData(formData: FormData): Promise<ImportFormState> {
  const user = await requireUser();
  // Anyone can open a demo, and large files would fill the free database.
  if (isDemoUser(user)) return { error: "A demo cannot load files." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a file." };
  }
  if (file.size > MAX_FILE_SIZE) return { error: FILE_SIZE_MESSAGE };

  const { data, error } = readFile(await file.text());
  if (!data) return { error: `Nothing was added. ${error}` };

  const result = await importWorkspace(user.id, data);
  if (result === "conflict") {
    return {
      error: "Nothing was added, because your data was changing. Try again.",
    };
  }

  revalidatePath("/", "layout");
  return { message: describeResult(result) };
}
