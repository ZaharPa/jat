"use client";

import { useEffect, useState } from "react";

// Lasts until the browser loads the whole site again.
let isOpen = false;

/**
 * Next.js makes this anew when the user goes to another section of JAT, which
 * then arrives with an animation. Pages inside a section change without it, and
 * so does the page that JAT was opened with.
 */
export default function SignedInTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  const [arrives] = useState(() => isOpen);

  useEffect(() => {
    isOpen = true;
  }, []);

  return (
    <div className={`flex flex-col gap-7 ${arrives ? "page-arrives" : ""}`}>
      {children}
    </div>
  );
}
