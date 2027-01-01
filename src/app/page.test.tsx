import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { SignedOutFolder } from "@/components/signed-out-folder";
import { isRegistrationHidden } from "@/lib/auth/registration";
import Home from "./page";

const pathname = vi.hoisted(() => ({ current: "/sign-in" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));
// Its Server Action needs a database.
vi.mock("@/components/demo-button", () => ({ DemoButton: () => null }));

afterEach(() => vi.unstubAllEnvs());

const LINK = 'href="/register"';
const renderTabs = (path: string) => {
  pathname.current = path;
  return renderToStaticMarkup(
    <SignedOutFolder hideRegistration={isRegistrationHidden()}>x</SignedOutFolder>,
  );
};

it("links to registration", () => {
  vi.stubEnv("HIDE_REGISTRATION", "");
  expect(renderToStaticMarkup(<Home />)).toContain(LINK);
  expect(renderTabs("/sign-in")).toContain(LINK);
});

it("hides the links when the setting says so, but not on the page itself", () => {
  vi.stubEnv("HIDE_REGISTRATION", "true");
  const home = renderToStaticMarkup(<Home />);
  expect(home).not.toContain(LINK);
  expect(home).toContain('href="/sign-in"');
  expect(renderTabs("/sign-in")).not.toContain(LINK);
  expect(renderTabs("/register")).toContain(LINK);
});
