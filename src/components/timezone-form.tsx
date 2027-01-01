"use client";

import { useActionState } from "react";
import { updateTimezone } from "@/lib/settings/actions";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { FormEnd } from "./form-end";

type TimezoneFormProps = {
  /** The saved setting, or an empty string for the browser's timezone. */
  timezone: string;
  timezones: readonly string[];
};

export function TimezoneForm({ timezone, timezones }: TimezoneFormProps) {
  const [state, formAction, pending] = useActionState(updateTimezone, {});
  const browserTimezone = useBrowserTimezone();

  return (
    <form action={formAction} className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="timezone" className="label">
          Timezone
        </label>
        <select
          id="timezone"
          name="timezone"
          defaultValue={timezone}
          // Without a new key, React goes back to the first default after saving.
          key={timezone}
          aria-describedby="timezone-hint"
          className="input"
        >
          <option value="">
            Same as my browser{browserTimezone && ` (${browserTimezone})`}
          </option>
          {timezones.map((name) => (
            <option key={name} value={name}>
              {name.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <p id="timezone-hint" className="text-sm text-muted">
          JAT shows dates and times in this timezone
        </p>
      </div>

      <FormEnd state={state} pending={pending} submitLabel="Save" />
    </form>
  );
}
