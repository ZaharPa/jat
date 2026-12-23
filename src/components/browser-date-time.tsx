"use client";

import { formatDateTime } from "@/lib/time/format";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";

/** Shows UTC, labelled as such, until the browser's timezone is known. */
export function BrowserDateTime({ date }: { date: Date }) {
  const timezone = useBrowserTimezone();

  return (
    <time dateTime={date.toISOString()}>
      {timezone
        ? formatDateTime(date, timezone)
        : `${formatDateTime(date, "UTC")} UTC`}
    </time>
  );
}
