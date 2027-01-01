import Link from "next/link";
import { DemoButton } from "@/components/demo-button";
import { STATUS_TONES } from "@/components/tones";
import { STATUS_LABELS } from "@/lib/applications/options";
import { isRegistrationHidden } from "@/lib/auth/registration";

const FOLDERS = [
  "SAVED",
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
] as const;

export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-[80rem] flex-1 items-center gap-x-16 gap-y-12 px-6 py-12 lg:grid-cols-2">
      <div className="flex flex-col items-start gap-6">
        <h1 className="text-6xl leading-none font-black tracking-tight sm:text-7xl lg:text-8xl">
          Welcome to JAT
        </h1>
        <p className="max-w-md text-xl font-medium">
          One place to keep track of your job search.
        </p>
        <div className="flex flex-wrap gap-4">
          {!isRegistrationHidden() && (
            <Link href="/register" className="btn btn-primary">
              Create an account
            </Link>
          )}
          <Link href="/sign-in" className="btn btn-raised">
            Sign in
          </Link>
        </div>
        <DemoButton />
      </div>
      <div aria-hidden="true">
        {FOLDERS.map((status, index) => (
          <div
            key={status}
            data-tone={STATUS_TONES[status]}
            className={index > 0 ? "relative -mt-12" : "relative"}
          >
            <div
              className="tab folder-tab w-max px-6 text-lg sm:px-9"
              style={{ marginLeft: `calc(${index} * 15% + 1rem)` }}
            >
              {STATUS_LABELS[status]}
            </div>
            <div className="slab h-28 last:lg:h-36" />
          </div>
        ))}
      </div>
    </main>
  );
}
