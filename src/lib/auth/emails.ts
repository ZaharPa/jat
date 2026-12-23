import type { Email } from "@/lib/email/send-email";

// These emails leave out the user's name. Anyone can register someone else's
// address, and the name would let them put their own text in the email.

export function confirmAddressEmail(baseURL: string, token: string): Email {
  const url = new URL("/api/auth/verify-email", baseURL);
  url.searchParams.set("token", token);
  url.searchParams.set("callbackURL", "/email-confirmed");

  return {
    subject: "Confirm your email address for JAT",
    text: `Open this link to confirm your email address:

${url}

The link works for 1 hour. To get a new one, sign in to JAT with your email and password.

If you did not create a JAT account, ignore this email.
`,
  };
}

export function accountExistsEmail(baseURL: string): Email {
  return {
    subject: "You already have a JAT account",
    text: `Someone, probably you, tried to create a JAT account with this email address, but it already has one.

Sign in: ${new URL("/sign-in", baseURL)}
Forgot your password? ${new URL("/forgot-password", baseURL)}

If this was not you, ignore this email. Nothing has changed.
`,
  };
}

export function resetPasswordEmail(baseURL: string, token: string): Email {
  const url = new URL("/reset-password", baseURL);
  url.searchParams.set("token", token);

  return {
    subject: "Set a new password for JAT",
    text: `Open this link to set a new password:

${url}

The link works once, for 1 hour. Setting a new password signs you out everywhere.

If you did not ask for this, ignore this email. Your password stays the same.
`,
  };
}
