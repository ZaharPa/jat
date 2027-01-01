import { PageFolder } from "@/components/page-folder";

/**
 * The page tabs around every page for signed-in users. They do not protect
 * the pages: each page calls requireUser itself.
 */
export default function SignedInLayout({ children }: LayoutProps<"/">) {
  return <PageFolder>{children}</PageFolder>;
}
