"use client";

import { formatDateTime, type DateTimeStyle } from "@/lib/time/format";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";

type BrowserDateTimeProps = { date: Date; style?: DateTimeStyle };

/** Shows UTC, labelled as such, until the browser's timezone is known. */
export function BrowserDateTime({ date, style }: BrowserDateTimeProps) {
  const timezone = useBrowserTimezone();

  return (
    <time dateTime={date.toISOString()}>
      {timezone
        ? formatDateTime(date, timezone, style)
        : `${formatDateTime(date, "UTC", style)} UTC`}
    </time>
  );
}
