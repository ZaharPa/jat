const HOUR_MS = 60 * 60 * 1000;

/** How long a demo workspace exists, however much it is used. */
export const DEMO_HOURS = 24;

/** AI requests and opened links for one demo. Other users get more. */
export const DEMO_DAILY_LIMIT = 5;

type MaybeDemoUser = { demoExpiresAt?: Date | null };

export const getDemoExpiry = (now: Date) =>
  new Date(now.getTime() + DEMO_HOURS * HOUR_MS);

/** Whether the user is a visitor trying JAT with sample data. */
export const isDemoUser = (user: MaybeDemoUser) => Boolean(user.demoExpiresAt);

/** An expired demo cannot be used any more, even if it is not deleted yet. */
export const isExpiredDemo = ({ demoExpiresAt }: MaybeDemoUser, now: Date) =>
  Boolean(demoExpiresAt && demoExpiresAt <= now);
