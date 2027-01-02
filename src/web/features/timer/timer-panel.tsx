"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { GoalId } from "@/domain/shared/ids.ts";
import { SidePanel } from "@/web/base/side-panel.tsx";
import { PanelTimer } from "@/web/features/timer/panel-timer.tsx";
import { usePanelOpen } from "@/web/shared/use-panel-open.ts";
import { useIsWideScreen } from "@/web/shared/use-wide-screen.ts";

function TimerPanel({ goalId }: { readonly goalId?: GoalId | undefined }): JSX.Element {
  const t = useTranslations();
  const wide = useIsWideScreen();
  const [open, changeOpen] = usePanelOpen();

  return (
    <SidePanel
      className="timer-panel side-panel-sidebar"
      trigger={{ className: "side-panel-sidebar", icon: "hourglass" }}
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
      <PanelTimer goalId={goalId} />
    </SidePanel>
  );
}

export { TimerPanel };
