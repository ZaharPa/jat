import { auth } from "@/lib/auth/auth";

// The link in confirmation emails. Better Auth's other endpoints stay private:
// the forms reach them through Server Actions.
export function GET(request: Request) {
  return auth.handler(request);
}
