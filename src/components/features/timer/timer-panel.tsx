"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef, useState } from "react";
import { SidePanel } from "@/components/base/side-panel.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { usePanelLayout } from "@/hooks/features/site/use-panel-layout.ts";
import { useIsWideScreen } from "@/hooks/shared/use-wide-screen.ts";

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
