import { formatDateTime } from "@/lib/time/format";
import { BrowserDateTime } from "./browser-date-time";

type DateTimeProps = {
  date: Date;
  /** The user's setting. Without one, the browser's timezone is used. */
  timezone: string | null | undefined;
};

/** Shows a stored moment in the user's timezone. */
export function DateTime({ date, timezone }: DateTimeProps) {
  if (!timezone) return <BrowserDateTime date={date} />;

  return (
    <time dateTime={date.toISOString()}>{formatDateTime(date, timezone)}</time>
  );
}
