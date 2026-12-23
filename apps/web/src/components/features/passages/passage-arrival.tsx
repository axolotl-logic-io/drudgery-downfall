"use client";

import { useEffect } from "react";
import { takeArrival } from "@/components/features/passages/arrival-note.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { usePanelLocation } from "@/hooks/shared/use-panel-location.ts";

// Says, on the page that opens after a passage moves or is removed, that it
// worked.
function PassageArrival(): null {
  const location = usePanelLocation();
  const notify = useNotification();
  useEffect(() => {
    const message = takeArrival(location);
    if (message !== undefined) {
      notify(message, { focus: true });
    }
  }, [location, notify]);
  return null;
}

export { PassageArrival };
