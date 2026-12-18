"use client";

import { Tabs } from "radix-ui";
import type { JSX, ReactNode } from "react";
import {
  type GrimoirePanelTab,
  selectGrimoirePanelTab,
  useGrimoirePanelTab,
} from "@/client/features/grimoires/grimoire-panel-tab.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { GRIMOIRE_PANEL_COPY } from "@/shared/presentation/copy/grimoire-sidebar.ts";

const TAB_ICONS = {
  essay: "list-essay",
  notes: "list-quick-note",
  timer: "hourglass",
} as const;

const PANEL_TABS: readonly GrimoirePanelTab[] = ["essay", "notes", "timer"];

function GrimoirePanelTabs({
  pages,
}: {
  readonly pages: Readonly<Record<GrimoirePanelTab, ReactNode>>;
}): JSX.Element {
  const selected = useGrimoirePanelTab();
  return (
    <Tabs.Root
      className="@container -mx-(--header-gutter) mx-0 mt-4 -mb-3 flex min-w-0 flex-1 flex-col"
      value={selected}
      onValueChange={selectGrimoirePanelTab}
    >
      <Tabs.List
        aria-label={GRIMOIRE_PANEL_COPY.tabs}
        data-button-tabs="folder"
        className="relative px-(--header-gutter)"
      >
        {PANEL_TABS.map((tab) => (
          <Tabs.Trigger data-button="tab" value={tab} key={tab}>
            <Icon name={TAB_ICONS[tab]} />
            {GRIMOIRE_PANEL_COPY.tabNames[tab]}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {PANEL_TABS.map((tab) => (
        <Tabs.Content
          className="min-w-0 flex-1 bg-field px-(--header-gutter) pt-3 pb-6"
          forceMount={true}
          hidden={selected !== tab}
          key={tab}
          value={tab}
        >
          {pages[tab]}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

export { GrimoirePanelTabs };
