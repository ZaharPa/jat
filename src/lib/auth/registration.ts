/**
 * Whether pages link to the registration form. Without an email domain, nobody
 * but the owner gets the confirmation email, so the live copy hides the links.
 * The form itself still works for those who know its address.
 */
export const isRegistrationHidden = () =>
  process.env.HIDE_REGISTRATION === "true";
