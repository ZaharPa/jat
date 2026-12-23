type AuthFailure = { status: number; code?: string };

const TOO_MANY_ATTEMPTS =
  "Too many attempts. Wait a few seconds and try again.";
const UNEXPECTED = "Something went wrong. Please try again.";

export function getRegisterError({ status, code }: AuthFailure): string {
  if (status === 429) return TOO_MANY_ATTEMPTS;

  switch (code) {
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "PASSWORD_TOO_SHORT":
      return "Use a password of at least 8 characters.";
    case "PASSWORD_TOO_LONG":
      return "Use a password of at most 128 characters.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists. Sign in instead.";
    default:
      return UNEXPECTED;
  }
}

/** Never reveals whether the email or the password was wrong. */
export function getSignInError({ status }: AuthFailure): string {
  if (status === 429) return TOO_MANY_ATTEMPTS;
  if (status >= 500) return UNEXPECTED;
  return "The email or password is incorrect.";
}
