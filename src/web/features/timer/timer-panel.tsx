"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef, useState } from "react";
import type { GoalId } from "@/domain/shared/ids.ts";
import { SidePanel } from "@/web/base/side-panel.tsx";
import { PanelTimer } from "@/web/features/timer/panel-timer.tsx";
import { useIsWideScreen } from "@/web/shared/use-wide-screen.ts";

function TimerPanel({ goalId }: { readonly goalId?: GoalId | undefined }): JSX.Element {
  const t = useTranslations();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wide = useIsWideScreen();
  const [open, setOpen] = useState<boolean>(false);

  return (
    <SidePanel
      className="timer-panel side-panel-sidebar"
      dialogRef={dialogRef}
      trigger={{ className: "side-panel-sidebar", icon: "hourglass" }}
      side="right"
      labels={{
        panel: t("timer.panelLabel"),
        expand: t("timer.openPanel"),
        collapse: t("timer.closePanel"),
      }}
      open={open}
      wide={wide}
      onOpenChange={setOpen}
    >
      <PanelTimer goalId={goalId} />
    </SidePanel>
  );
}

export { TimerPanel };
