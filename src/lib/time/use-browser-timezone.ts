import { useSyncExternalStore } from "react";
import { getCurrentName } from "./timezones";

const subscribe = () => () => {};
const getBrowserTimezone = () =>
  getCurrentName(Intl.DateTimeFormat().resolvedOptions().timeZone);

/** Returns null on the server, which does not know the browser's timezone. */
export function useBrowserTimezone(): string | null {
  return useSyncExternalStore(subscribe, getBrowserTimezone, () => null);
}
