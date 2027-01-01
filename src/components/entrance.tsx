"use client";

import { useEffect, useState } from "react";

// Lasts until the browser loads the whole site again.
let hasPlayed = false;

/**
 * Lets the blocks inside arrive one after another, but only the first time.
 * The dashboard is opened too often to wait for that every time.
 */
export function Entrance({ children }: { children: React.ReactNode }) {
  const [isFirst] = useState(() => !hasPlayed);

  useEffect(() => {
    hasPlayed = true;
  }, []);

  return (
    <div data-entrance={isFirst || undefined} className="contents">
      {children}
    </div>
  );
}
