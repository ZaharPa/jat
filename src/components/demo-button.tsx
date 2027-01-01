"use client";

import { useActionState } from "react";
import { startDemo, type DemoState } from "@/lib/demo/actions";

const initialState: DemoState = {};

/** Opens a demo with sample data, without an account. */
export function DemoButton() {
  const [state, action, isPending] = useActionState(startDemo, initialState);

  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <button
        type="submit"
        disabled={isPending}
        className="btn btn-raised"
        aria-describedby="demo-hint"
      >
        {isPending ? "Opening the demo…" : "Try the demo"}
      </button>
      <p id="demo-hint" className="text-sm text-muted">
        Sample data, no registration. You can change everything in it.
      </p>
      <p role="alert" className="text-sm font-medium text-error empty:hidden">
        {state.error}
      </p>
    </form>
  );
}
