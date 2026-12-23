"use server";

import { redirect } from "next/navigation";
import { getRegisterError, getSignInError } from "./form-errors";
import { callAuth } from "./request";

/** What a form shows after a failed attempt. Never includes the password. */
export type AuthFormState = {
  error?: string;
  name?: string;
  email?: string;
  rememberMe?: boolean;
};

// A form can be sent with missing or non-text fields, whatever the page allows.
function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

export async function register(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const name = readText(formData, "name").trim();
  const email = readText(formData, "email").trim();
  const password = readText(formData, "password");

  const rememberMe = formData.has("rememberMe");

  if (!name) return { error: "Enter your name.", name, email, rememberMe };

  const result = await callAuth("/sign-up/email", {
    name,
    email,
    password,
    rememberMe,
  });
  if (!result.ok) {
    return { error: getRegisterError(result), name, email, rememberMe };
  }

  redirect("/workspace");
}

export async function signIn(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readText(formData, "email").trim();
  const password = readText(formData, "password");
  const rememberMe = formData.has("rememberMe");

  const result = await callAuth("/sign-in/email", {
    email,
    password,
    rememberMe,
  });
  if (!result.ok) return { error: getSignInError(result), email, rememberMe };

  redirect("/workspace");
}

export async function signOut(): Promise<void> {
  const result = await callAuth("/sign-out");
  // Do not look signed out while the session still works.
  if (!result.ok) throw new Error("Signing out failed.");

  redirect("/sign-in");
}
