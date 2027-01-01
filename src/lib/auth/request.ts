import "server-only";
import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { auth } from "./auth";

type AuthPath =
  | "/sign-up/email"
  | "/sign-in/email"
  | "/sign-out"
  | "/request-password-reset"
  | "/reset-password"
  | "/delete-user"
  | "/start-demo";

// The database decides when a session ends. Pages cannot renew a cookie while
// rendering, so the cookie has to outlast every extension. Browsers allow at
// most 400 days.
const SESSION_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

export type AuthResult =
  | { ok: true }
  | { ok: false; status: number; code?: string };

/**
 * Sends a Server Action's request through Better Auth's HTTP handler and
 * passes the cookies it sets on to the browser.
 *
 * Calling `auth.api` directly would be shorter, but it skips the rate limits
 * that slow down password guessing.
 */
export async function callAuth(
  path: AuthPath,
  body: Record<string, string | boolean> = {},
): Promise<AuthResult> {
  const { baseURL, authCookies } = await auth.$context;
  const incoming = await headers();

  const requestHeaders = new Headers({
    "content-type": "application/json",
    // Next.js has already checked that the action was called from this site.
    origin: new URL(baseURL).origin,
  });
  for (const name of ["cookie", "user-agent", "x-forwarded-for"]) {
    const value = incoming.get(name);
    if (value) requestHeaders.set(name, value);
  }

  const response = await auth.handler(
    new Request(`${baseURL}${path}`, {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify(body),
    }),
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    return { ok: false, status: response.status, code: error?.code };
  }

  const cookieStore = await cookies();
  const setCookie = response.headers.get("set-cookie") ?? "";
  for (const [name, cookie] of parseSetCookieHeader(setCookie)) {
    const options = toCookieOptions(cookie);
    // Signing out sets a max age of 0 to delete the cookie.
    if (name === authCookies.sessionToken.name && options.maxAge !== 0) {
      options.maxAge = SESSION_COOKIE_MAX_AGE;
    }
    cookieStore.set(name, cookie.value, options);
  }

  return { ok: true };
}
