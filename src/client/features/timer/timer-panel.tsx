"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef, useState } from "react";
import { SidePanel } from "@/client/base/side-panel.tsx";
import { usePanelLayout } from "@/client/features/site/use-panel-layout.ts";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { useIsWideScreen } from "@/client/shared/use-wide-screen.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";

function TimerPanel({
  grimoireId,
}: {
  readonly grimoireId?: GrimoireId | undefined;
}): JSX.Element {
  const t = useTranslations();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wide = useIsWideScreen();
  const [open, setOpen] = useState<boolean>(false);
  const [slides, setSlides] = useState(false);
  usePanelLayout("timer", open, slides);
  function changeOpen(shouldOpen: boolean): void {
    setOpen(shouldOpen);
    setSlides(true);
  }

  return (
    <SidePanel
      className="timer-panel side-panel-sidebar"
      dialogRef={dialogRef}
      trigger={{ className: "side-panel-sidebar end-0", icon: "hourglass" }}
      side="right"
      labels={{
        panel: t("timer.panelLabel"),
        expand: t("timer.openPanel"),
        collapse: t("timer.closePanel"),
      }}
      open={open}
      wide={wide}
      onOpenChange={changeOpen}
    >
      <PanelTimer grimoireId={grimoireId} />
    </SidePanel>
  );
}

export { TimerPanel };
