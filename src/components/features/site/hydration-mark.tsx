"use client";

import { useEffect } from "react";
import { HYDRATED_ATTRIBUTE } from "@/hooks/shared/use-hydrated.ts";

// Marks the document when the site layout hydrates. It stays marked until
// the next full page load. Only the Playwright tests read the mark, to wait
// until the page is ready.
function HydrationMark(): null {
  useEffect(() => {
    document.documentElement.setAttribute(HYDRATED_ATTRIBUTE, "");
  }, []);
  return null;
}

export { HydrationMark };
