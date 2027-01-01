import { PageFolder } from "@/components/page-folder";
import { getCurrentUser } from "@/lib/auth/session";
import { DEMO_HOURS, isDemoUser } from "@/lib/demo/demo-user";

/**
 * The page tabs around every page for signed-in users. They do not protect
 * the pages: each page calls requireUser itself.
 */
export default async function SignedInLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();

  return (
    <>
      {user && isDemoUser(user) && (
        <p className="border-b-3 border-line px-4 py-2 text-center text-sm font-medium">
          This is a demo with sample data. Change anything you like: it is
          deleted {DEMO_HOURS} hours after you opened it.
        </p>
      )}
      <PageFolder>{children}</PageFolder>
    </>
  );
}
