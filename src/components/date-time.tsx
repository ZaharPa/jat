import { formatDateTime, type DateTimeStyle } from "@/lib/time/format";
import { BrowserDateTime } from "./browser-date-time";

type DateTimeProps = {
  date: Date;
  /** The user's setting. Without one, the browser's timezone is used. */
  timezone: string | null | undefined;
  style?: DateTimeStyle;
};

/** Shows a stored moment in the user's timezone. */
export function DateTime({ date, timezone, style }: DateTimeProps) {
  if (!timezone) return <BrowserDateTime date={date} style={style} />;

  return (
    <time dateTime={date.toISOString()}>
      {formatDateTime(date, timezone, style)}
    </time>
  );
}
