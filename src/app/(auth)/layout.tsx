import { SignedOutFolder } from "@/components/signed-out-folder";
import { isRegistrationHidden } from "@/lib/auth/registration";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <SignedOutFolder hideRegistration={isRegistrationHidden()}>
      {children}
    </SignedOutFolder>
  );
}
