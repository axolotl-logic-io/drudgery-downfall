"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useRef, useState } from "react";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import { SidePanel } from "@/web/base/side-panel.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useSettling } from "@/web/base/use-hydrated.ts";
import { EssayNotes } from "@/web/features/essays/essay-notes.tsx";
import { EssayPanelTabs } from "@/web/features/essays/essay-panel-tabs.tsx";
import { EssayPanelTimeLeft } from "@/web/features/essays/essay-panel-time-left.tsx";
import { EssayTools } from "@/web/features/essays/essay-tools.tsx";
import { useHeaderPanelHost } from "@/web/features/site/header-panel-context.ts";
import { PanelTimer } from "@/web/features/timer/panel-timer.tsx";
import { usePanelLocation } from "@/web/shared/use-panel-location.ts";
import { useIsWideScreen } from "@/web/shared/use-wide-screen.ts";

function EssayPanel({
  address,
  view,
  notes,
  children,
}: {
  readonly address: EssayAddress;
  readonly view: EssayToolsView;
  readonly notes: readonly EssayNote[];
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const triggerHost = useHeaderPanelHost();
  const settling = useSettling();
  const isWide = useIsWideScreen();
  const location = usePanelLocation();
  const [choice, setChoice] = useState<
    | {
        readonly location: string;
        readonly expanded: boolean;
      }
    | undefined
  >(undefined);
  const open =
    choice !== undefined && (isWide || choice.location === location) ? choice.expanded : false;
  const dialogRef = useRef<HTMLDialogElement>(null);
  function changeOpen(shouldOpen: boolean): void {
    setChoice({ location, expanded: shouldOpen });
  }
  return (
    <div className="essay-panel-layout flex min-w-0 flex-1 flex-col" data-settling={settling}>
      <Stack className="flex-1" gap={6}>
        {children}
      </Stack>
      <SidePanel
        className="side-panel-essay side-panel-sidebar"
        dialogRef={dialogRef}
        trigger={{
          className: "side-panel-sidebar",
          host: triggerHost,
        }}
        side="right"
        labels={{
          panel: t("essayPanel.label"),
          expand: t("essayPanel.open"),
          collapse: t("essayPanel.close"),
        }}
        open={open}
        wide={isWide}
        onOpenChange={changeOpen}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <EssayPanelTimeLeft />
          <EssayPanelTabs
            pages={{
              essay: <EssayTools address={address} view={view} />,
              notes: <EssayNotes address={address} notes={notes} />,
              timer: <PanelTimer goalId={address.goalId} />,
            }}
          />
        </div>
      </SidePanel>
    </div>
  );
}

export { EssayPanel };
