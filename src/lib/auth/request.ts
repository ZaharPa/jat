import "server-only";
import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { auth } from "./auth";

type AuthPath = "/sign-up/email" | "/sign-in/email" | "/sign-out";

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
  body: Record<string, string> = {},
): Promise<AuthResult> {
  const { baseURL } = await auth.$context;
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
    cookieStore.set(name, cookie.value, toCookieOptions(cookie));
  }

  return { ok: true };
}
