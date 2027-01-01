/**
 * Whether JAT can send emails. Without them, nobody has to confirm an address,
 * and a forgotten password cannot be reset.
 */
export function areEmailsOn(): boolean {
  return process.env.ACCOUNT_EMAILS !== "off";
}
