import { SignedOutFolder } from "@/components/signed-out-folder";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <SignedOutFolder>{children}</SignedOutFolder>;
}
