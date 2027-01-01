import type { PreferredView } from "@/generated/prisma/enums";
import { VIEW_LABELS } from "@/lib/applications/options";
import { switchView } from "@/lib/settings/actions";

/** Switches between the table and the board. JAT remembers the choice. */
export function ViewSwitch({ view }: { view: PreferredView }) {
  return (
    <form
      action={switchView}
      role="group"
      aria-label="View"
      className="segments"
    >
      {Object.entries(VIEW_LABELS).map(([value, label]) => (
        <button
          key={value}
          type="submit"
          name="view"
          value={value}
          aria-pressed={value === view}
          className="segment"
        >
          {label}
        </button>
      ))}
    </form>
  );
}
