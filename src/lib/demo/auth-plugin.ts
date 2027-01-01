import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { createDemo } from "./demo";

export const START_DEMO_PATH = "/start-demo";

/** Lets a visitor start a demo and signs them in to it, without a password. */
export const demoPlugin = {
  id: "demo",
  endpoints: {
    startDemo: createAuthEndpoint(
      START_DEMO_PATH,
      { method: "POST" },
      async (ctx) => {
        const userId = await createDemo();
        if (!userId) {
          throw new APIError("SERVICE_UNAVAILABLE", { code: "TOO_MANY_DEMOS" });
        }
        const { internalAdapter } = ctx.context;
        const user = await internalAdapter.findUserById(userId);
        const session = await internalAdapter.createSession(userId);
        if (!user || !session) throw new APIError("INTERNAL_SERVER_ERROR");

        await setSessionCookie(ctx, { session, user });
        return ctx.json({ ok: true });
      },
    ),
  },
  // Each demo fills the database with sample data, so slow down repeated ones.
  rateLimit: [
    {
      pathMatcher: (path) => path === START_DEMO_PATH,
      window: 60 * 60,
      max: 10,
    },
  ],
} satisfies BetterAuthPlugin;
