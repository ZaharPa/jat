"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { savePreferredView } from "./save-preferred-view";
import { saveTimezone } from "./save-timezone";

export type SettingsFormState = { error?: string; message?: string };

export async function updateTimezone(
  _previous: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const user = await requireUser();

  const value = formData.get("timezone");
  if (typeof value !== "string" || !(await saveTimezone(user.id, value))) {
    return { error: "Choose a timezone from the list." };
  }

  // Pages the browser has kept still show times in the old timezone.
  revalidatePath("/", "layout");
  return { message: "Timezone saved." };
}

/** Shows applications as a table or a board, now and from now on. */
export async function switchView(formData: FormData): Promise<void> {
  const user = await requireUser();

  await savePreferredView(user.id, formData.get("view"));
  revalidatePath("/applications");
  redirect("/applications");
}
