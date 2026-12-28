"use client";

import { useEffect } from "react";
import { takeArrival } from "@/web/features/passages/arrival-note.ts";
import { useNotification } from "@/web/shared/use-notification.ts";
import { usePanelLocation } from "@/web/shared/use-panel-location.ts";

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
