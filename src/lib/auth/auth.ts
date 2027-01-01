import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { betterAuth } from "better-auth/minimal";
import { after } from "next/server";
import { demoPlugin, START_DEMO_PATH } from "@/lib/demo/auth-plugin";
import { isDemoUser } from "@/lib/demo/demo-user";
import { areEmailsOn } from "@/lib/email/emails-on";
import { sendEmail } from "@/lib/email/send-email";
import { prisma } from "@/lib/prisma";
import {
  accountExistsEmail,
  confirmAddressEmail,
  resetPasswordEmail,
} from "./emails";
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

/** How long links in emails work, in seconds. The emails say 1 hour. */
const LINK_LIFETIME = 60 * 60;

export const auth = betterAuth({
  baseURL,
  secret,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
    // Registration writes a user and a sign-in account: save both or neither.
    transaction: true,
  }),
  user: {
    // JAT's own fields, returned with the signed-in user. Only JAT's own code
    // changes them.
    additionalFields: {
      timezone: { type: "string", required: false, input: false },
      demoExpiresAt: { type: "date", required: false, input: false },
      preferredView: {
        type: "string",
        required: false,
        input: false,
        // As in the database. Without it, registering an email that already has
        // an account would answer differently.
        defaultValue: "TABLE",
      },
    },
    // The database deletes the workspace together with the user.
    deleteUser: {
      enabled: true,
      // Reset links hold the user's ID, but no relation deletes them.
      beforeDelete: async ({ id }) => {
        await prisma.verification.deleteMany({ where: { value: id } });
      },
    },
  },
  plugins: [demoPlugin],
  hooks: {
    before: createAuthMiddleware(async ({ path, body }) => {
      // Without a password, Better Auth would delete the account of anyone who
      // signed in within the last day.
      if (path === "/delete-user" && !body?.password) {
        throw new APIError("BAD_REQUEST", { code: "INVALID_PASSWORD" });
      }
    }),
  },
  emailAndPassword: {
    enabled: true,
    // Also makes registering answer the same way for new and existing emails.
    // Without emails, registering signs the user in at once instead.
    requireEmailVerification: areEmailsOn(),
    onExistingUserSignUp: async ({ user }) =>
      sendEmail(user.email, accountExistsEmail(baseURL)),
    // Links straight to the page: Better Auth's own link would redirect there.
    // Better Auth refuses reset requests when there is nothing to send with.
    sendResetPassword: areEmailsOn()
      ? async ({ user, token }) => {
          // A demo has no password, and its address does not exist. Better
          // Auth's type leaves out JAT's own fields.
          if (isDemoUser(user as { demoExpiresAt?: Date | null })) return;
          await sendEmail(user.email, resetPasswordEmail(baseURL, token));
        }
      : undefined,
    resetPasswordTokenExpiresIn: LINK_LIFETIME,
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }) => {
      await prisma.$transaction([
        // The link proved that the address is theirs.
        prisma.user.update({
          where: { id: user.id },
          data: { emailVerified: true },
        }),
        // Better Auth ends only the link that was used, not older ones.
        prisma.verification.deleteMany({ where: { value: user.id } }),
      ]);
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, token }) =>
      sendEmail(user.email, confirmAddressEmail(baseURL, token)),
    sendOnSignUp: areEmailsOn(),
    // Only after the right password.
    sendOnSignIn: true,
    expiresIn: LINK_LIFETIME,
  },
  // A copy of the database must not contain working reset links.
  verification: { storeIdentifier: "hashed" },
  rateLimit: {
    // Vercel can run several servers, which do not share their memory.
    storage: "database",
    customRules: {
      // Registering sends an email, so limit it like Better Auth's other
      // endpoints that do.
      "/sign-up/email": { window: 60, max: 3 },
      // Slows down guessing the password in a browser left signed in.
      "/delete-user": { window: 60, max: 5 },
    },
  },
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
          // A demo ends at its own time, so its session should not end sooner.
          const rememberMe =
            context?.body?.rememberMe === true ||
            context?.path === START_DEMO_PATH;
          const expiresAt = getSessionExpiry(rememberMe, new Date());
          return { data: { ...session, rememberMe, expiresAt } };
        },
      },
    },
  },
  advanced: {
    database: { generateId: "uuid" },
    // Answer without waiting for the email: the wait would reveal whether an
    // account exists. after() keeps a serverless host running until it is sent.
    backgroundTasks: { handler: (task) => after(task) },
  },
});
