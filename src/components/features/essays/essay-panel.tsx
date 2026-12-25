"use client";

import { type JSX, type ReactNode, use, useRef, useState } from "react";
import { SidePanel } from "@/components/base/side-panel.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { EssayNotes } from "@/components/features/essays/essay-notes.tsx";
import { EssayPanelTabs } from "@/components/features/essays/essay-panel-tabs.tsx";
import { EssayPanelTimeLeft } from "@/components/features/essays/essay-panel-time-left.tsx";
import { EssayTools } from "@/components/features/essays/essay-tools.tsx";
import { HeaderPanelContext } from "@/components/features/site/header-panel-context.ts";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { ESSAY_PANEL_COPY } from "@/copy/features/essays/essay-panel.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayNote } from "@/domain/features/essays/essay-note.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import { usePanelLayout } from "@/hooks/features/site/use-panel-layout.ts";
import { useSettling } from "@/hooks/shared/use-hydrated.ts";
import { usePanelLocation } from "@/hooks/shared/use-panel-location.ts";
import { useIsWideScreen } from "@/hooks/shared/use-wide-screen.ts";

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
  const triggerHost = use(HeaderPanelContext)?.host ?? null;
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
    choice !== undefined && (isWide || choice.location === location)
      ? choice.expanded
      : false;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [slides, setSlides] = useState(false);
  usePanelLayout("essay", open, slides);
  function changeOpen(shouldOpen: boolean): void {
    setChoice({ location, expanded: shouldOpen });
    setSlides(true);
  }
  return (
    <div
      className="essay-panel-layout flex min-w-0 flex-1 flex-col motion-safe:data-[slides=true]:transition-panel-gutter lg:data-[sidebar-open=true]:pe-(--essay-dock-inset)"
      data-settling={settling}
      data-sidebar-open={open}
      data-slides={slides}
    >
      <Stack className="flex-1" gap={6}>
        {children}
      </Stack>
      <SidePanel
        className="side-panel-essay side-panel-sidebar lg:z-(--z-dock)"
        dialogRef={dialogRef}
        trigger={{
          className: "side-panel-sidebar pointer-events-auto end-0",
          host: triggerHost,
        }}
        side="right"
        labels={{
          panel: ESSAY_PANEL_COPY.label,
          expand: ESSAY_PANEL_COPY.open,
          collapse: ESSAY_PANEL_COPY.close,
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
              timer: <PanelTimer grimoireId={address.grimoireId} />,
            }}
          />
        </div>
      </SidePanel>
    </div>
  );
}

export { EssayPanel };
