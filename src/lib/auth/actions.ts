"use server";

import { redirect } from "next/navigation";
import { areEmailsOn } from "@/lib/email/emails-on";
import {
  getAccountError,
  getDeleteAccountError,
  getSignInError,
} from "./form-errors";
import { callAuth } from "./request";
import { requireUser } from "./session";

/** What a form shows after an attempt. Never includes the password. */
export type AuthFormState = {
  error?: string;
  message?: string;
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

  if (!name) return { error: "Enter your name.", name, email };

  const result = await callAuth("/sign-up/email", { name, email, password });
  if (!result.ok) return { error: getAccountError(result), name, email };

  // With emails on, the same page whether or not the email already had an
  // account. Without them, the user is already signed in.
  redirect(areEmailsOn() ? "/check-email" : "/dashboard");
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

  redirect("/dashboard");
}

export async function requestPasswordReset(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readText(formData, "email").trim();

  const result = await callAuth("/request-password-reset", { email });
  if (!result.ok) return { error: getAccountError(result), email };

  return {
    message: `If ${email} has a JAT account, we have sent it a link to set a new password.`,
    email,
  };
}

export async function resetPassword(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const result = await callAuth("/reset-password", {
    token: readText(formData, "token"),
    newPassword: readText(formData, "password"),
  });
  if (!result.ok) return { error: getAccountError(result) };

  redirect("/password-changed");
}

export async function signOut(): Promise<void> {
  const result = await callAuth("/sign-out");
  // Do not look signed out while the session still works.
  if (!result.ok) throw new Error("Signing out failed.");

  redirect("/sign-in");
}

/** Deletes the signed-in user and everything they keep in JAT. */
export async function deleteAccount(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  await requireUser();

  const result = await callAuth("/delete-user", {
    password: readText(formData, "password"),
  });
  if (!result.ok) return { error: getDeleteAccountError(result) };

  redirect("/account-deleted");
}
