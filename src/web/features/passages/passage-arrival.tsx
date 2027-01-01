"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { takeArrival } from "@/web/features/passages/arrival-note.ts";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import { useNotification } from "@/web/shared/use-notification.ts";
import { usePanelLocation } from "@/web/shared/use-panel-location.ts";

function PassageArrival(): null {
  const location = usePanelLocation();
  const notify = useNotification();
  const { noticeOf } = usePassageChangeAction();
  const undoLabel: string = useTranslations()("passages.undo");
  useEffect(() => {
    const arrival = takeArrival(location);
    if (arrival?.kind === "message") {
      const { message, undo } = noticeOf(arrival.message, arrival);
      notify(message, {
        focus: true,
        ...(undo !== undefined && { action: { label: undoLabel, run: undo } }),
      });
    } else if (arrival?.kind === "started") {
      document.querySelector<HTMLElement>("[data-new-passage]")?.focus();
    }
  }, [location, noticeOf, notify, undoLabel]);
  return null;
}

export { PassageArrival };
