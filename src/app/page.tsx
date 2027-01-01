import Link from "next/link";
import { DemoButton } from "@/components/demo-button";
import { STATUS_TONES } from "@/components/tones";
import { STATUS_LABELS } from "@/lib/applications/options";

const FOLDERS = [
  "SAVED",
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
] as const;

export default function Home() {
  return (
    <main className="mx-auto grid w-full max-w-[80rem] flex-1 items-center gap-x-16 gap-y-12 overflow-clip px-6 py-12 lg:grid-cols-2">
      <div className="flex flex-col items-start gap-6">
        <h1 className="text-6xl leading-none font-black tracking-tight sm:text-7xl lg:text-8xl">
          Welcome to JAT
        </h1>
        <p className="max-w-md text-xl font-medium">
          One place to keep track of your job search.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/register" className="btn btn-primary">
            Create an account
          </Link>
          <Link href="/sign-in" className="btn btn-raised">
            Sign in
          </Link>
        </div>
        <DemoButton />
        <Link href="/privacy" className="link text-sm">
          Privacy
        </Link>
      </div>
      <div aria-hidden="true" className="drawer">
        {FOLDERS.map((status, index) => (
          <div
            key={status}
            data-tone={STATUS_TONES[status]}
            style={{ "--i": index } as React.CSSProperties}
            // Each folder reaches under the next, so lifting it leaves no gap.
            // The empty space beside a tab belongs to the folder behind it.
            className="lift-area pointer-events-none relative not-first:-mt-19"
          >
            <div className="lift">
              <div
                className="tab folder-tab pointer-events-auto w-max px-6 text-lg sm:px-9"
                style={{ marginLeft: `calc(${index} * 15% + 1rem)` }}
              >
                {STATUS_LABELS[status]}
              </div>
              <div className="slab pointer-events-auto h-35" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
