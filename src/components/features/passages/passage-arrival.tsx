"use client";

import { useEffect } from "react";
import { takeArrival } from "@/components/features/passages/arrival-note.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { usePanelLocation } from "@/hooks/shared/use-panel-location.ts";

// Says, on the page that opens after a passage moves or is removed, or after the
// user leaves a grimoire, that it worked. On a grimoire just started, focuses
// New passage, the next step.
function PassageArrival(): null {
  const location = usePanelLocation();
  const notify = useNotification();
  useEffect(() => {
    const arrival = takeArrival(location);
    if (arrival?.kind === "message") {
      notify(arrival.message, { focus: true });
    } else if (arrival?.kind === "started") {
      document.querySelector<HTMLElement>("[data-new-passage]")?.focus();
    }
  }, [location, notify]);
  return null;
}

export { PassageArrival };
