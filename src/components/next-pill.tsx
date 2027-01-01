import type { NextActivity } from "@/lib/applications/next-activity";
import { DateTime } from "./date-time";
import { KIND_TONES } from "./tones";

type NextPillProps = {
  next: NextActivity;
  timezone: string | null | undefined;
};

/** What is next for an application, such as Technical, Jan 4. */
export function NextPill({ next, timezone }: NextPillProps) {
  return (
    <span
      data-tone={KIND_TONES[next.kind]}
      className="pill [overflow-wrap:anywhere]"
    >
      {next.title}
      {next.kind === "assessment" ? " due " : ", "}
      <DateTime date={next.at} timezone={timezone} style="day" />
    </span>
  );
}
