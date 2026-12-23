import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth/minimal";
import { prisma } from "@/lib/prisma";

const baseURL = process.env.BETTER_AUTH_URL;
const secret = process.env.BETTER_AUTH_SECRET;

// Without this check, Better Auth would guess the address and, during
// development, sign cookies with a publicly known secret.
if (!baseURL || !secret) {
  throw new Error(
    "BETTER_AUTH_URL or BETTER_AUTH_SECRET is not set. Copy the lines from .env.example to .env.",
  );
}

export const auth = betterAuth({
  baseURL,
  secret,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
    // Registration writes a user and a sign-in account: save both or neither.
    transaction: true,
  }),
  emailAndPassword: { enabled: true },
  // Pages cannot write cookies while rendering, so the browser's cookie could
  // not follow a session that is extended on use. Sessions last 7 days.
  session: { disableSessionRefresh: true },
  advanced: { database: { generateId: "uuid" } },
});
