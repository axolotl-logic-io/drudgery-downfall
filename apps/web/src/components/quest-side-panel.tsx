"use client";

import {
  type JSX,
  type ReactNode,
  use,
  useCallback,
  useRef,
  useState,
} from "react";
import { HeaderPanelContext } from "@/components/header-panel-context.ts";
import { QuestPanelNavigationContext } from "@/components/quest-panel-navigation-context.ts";
import { SidePanel } from "@/components/side-panel.tsx";
import { useSettling } from "@/components/use-hydrated.ts";
import { usePanelLocation } from "@/components/use-panel-location.ts";
import { useWideScreen } from "@/components/use-wide-screen.ts";

function QuestSidePanel({
  children,
  panel,
  labels,
}: {
  readonly children?: ReactNode;
  readonly panel: ReactNode;
  readonly labels: {
    readonly label: string;
    readonly expand: string;
    readonly collapse: string;
  };
}): JSX.Element {
  const triggerHost = use(HeaderPanelContext)?.host ?? null;
  const settling = useSettling();
  const wide = useWideScreen();
  // A drawer's manual choice belongs to the location where it was made.
  // A docked panel keeps its choice across navigation.
  const location = usePanelLocation();
  const [choice, setChoice] = useState<
    | {
        readonly location: string;
        readonly expanded: boolean;
      }
    | undefined
  >(undefined);
  let open = false;
  if (choice !== undefined && (wide || choice.location === location)) {
    open = choice.expanded;
  }
  const dialogRef = useRef<HTMLDialogElement>(null);
  const changeOpen = useCallback(
    (next: boolean): void => {
      setChoice({ location, expanded: next });
    },
    [location],
  );
  const follow = useCallback((): void => {
    if (!wide) {
      changeOpen(false);
    }
  }, [changeOpen, wide]);
  return (
    <div
      className="quest-layout flex min-w-0 flex-1 flex-col motion-safe:has-[>.quest-sidebar-frame[data-slides]]:transition-panel-gutter lg:data-[sidebar-open=true]:pe-(--quest-dock-inset)"
      data-settling={settling}
      data-sidebar-open={open}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-8">{children}</div>
      <SidePanel
        kind="quest"
        className="quest-sidebar-frame side-panel-quest side-panel-sidebar text-sm lg:z-20"
        dialogRef={dialogRef}
        triggerClassName="quest-sidebar-expand side-panel-sidebar quest-panel-open:invisible pointer-events-auto end-0"
        triggerHost={triggerHost}
        side="right"
        label={labels.label}
        openLabel={labels.expand}
        closeLabel={labels.collapse}
        open={open}
        wide={wide}
        onOpenChange={changeOpen}
      >
        <QuestPanelNavigationContext value={follow}>
          {panel}
        </QuestPanelNavigationContext>
      </SidePanel>
    </div>
  );
}

export { QuestSidePanel };
