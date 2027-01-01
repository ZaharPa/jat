type AuthFailure = { status: number; code?: string };

const TOO_MANY_ATTEMPTS =
  "Too many attempts. Wait a minute and try again.";
const UNEXPECTED = "Something went wrong. Please try again.";

/** Explains a failed registration, reset request or password reset. */
export function getAccountError({ status, code }: AuthFailure): string {
  if (status === 429) return TOO_MANY_ATTEMPTS;

  switch (code) {
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    // Only when emails are off. Otherwise registering never says so.
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "This email already has an account. Sign in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Use a password of at least 8 characters.";
    case "PASSWORD_TOO_LONG":
      return "Use a password of at most 128 characters.";
    case "INVALID_TOKEN":
      return "This link has expired or was already used. Request a new one.";
    default:
      return UNEXPECTED;
  }
}

/**
 * Never reveals whether the email or the password was wrong. Better Auth says
 * that an email is unconfirmed only after the right password.
 */
export function getSignInError({ status, code }: AuthFailure): string {
  if (status === 429) return TOO_MANY_ATTEMPTS;
  if (status >= 500) return UNEXPECTED;
  if (code === "EMAIL_NOT_VERIFIED") {
    return "Confirm your email address first. We have sent you a new link.";
  }
  return "The email or password is incorrect.";
}

/** Explains why an account was not deleted. */
export function getDeleteAccountError({ status, code }: AuthFailure): string {
  if (status === 429) return TOO_MANY_ATTEMPTS;
  if (code === "INVALID_PASSWORD" || code === "PASSWORD_TOO_LONG") {
    return "The password is incorrect.";
  }
  return UNEXPECTED;
}
