const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// Short enough to go unnoticed, long enough to avoid a write on every page.
const EXTEND_AT_MOST_EVERY = MINUTE;

/** When a session ends if it is not used again after `lastUsed`. */
export function getSessionExpiry(rememberMe: boolean, lastUsed: Date): Date {
  const lifetime = rememberMe ? 7 * 24 * HOUR : 2 * HOUR;
  return new Date(lastUsed.getTime() + lifetime);
}

/** Returns the new expiry for a session in use, or null if it can wait. */
export function getExtendedExpiry(
  session: { rememberMe: boolean; expiresAt: Date },
  now: Date,
): Date | null {
  const expiresAt = getSessionExpiry(session.rememberMe, now);
  const gained = expiresAt.getTime() - session.expiresAt.getTime();
  return gained >= EXTEND_AT_MOST_EVERY ? expiresAt : null;
}
