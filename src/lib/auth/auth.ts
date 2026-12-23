import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth/minimal";
import { prisma } from "@/lib/prisma";
import { getSessionExpiry } from "./session-lifetime";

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
  session: {
    // JAT extends sessions itself, in session.ts: Better Auth never extends
    // those without "Remember me".
    disableSessionRefresh: true,
    additionalFields: {
      rememberMe: { type: "boolean", defaultValue: false, input: false },
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session, context) => {
          const rememberMe = context?.body?.rememberMe === true;
          const expiresAt = getSessionExpiry(rememberMe, new Date());
          return { data: { ...session, rememberMe, expiresAt } };
        },
      },
    },
  },
  advanced: { database: { generateId: "uuid" } },
});
