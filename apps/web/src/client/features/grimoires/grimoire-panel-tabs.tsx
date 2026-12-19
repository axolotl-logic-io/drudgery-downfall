"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { JSX, ReactNode } from "react";
import {
  type GrimoirePanelTab,
  selectGrimoirePanelTab,
  useGrimoirePanelTab,
} from "@/client/features/grimoires/grimoire-panel-tab.ts";
import { Tab, TabList } from "@/client/shared/ui/tabs.tsx";
import { GRIMOIRE_PANEL_COPY } from "@/shared/presentation/copy/grimoire-sidebar.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";

const TAB_ICONS = {
  essay: "list-essay",
  notes: "list-quick-note",
  timer: "hourglass",
} as const;

const PANEL_TABS: readonly GrimoirePanelTab[] = ["essay", "notes", "timer"];

function chooseGrimoirePanelTab(value: unknown): void {
  if (value === "essay" || value === "notes" || value === "timer") {
    selectGrimoirePanelTab(value);
  }
}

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
      onValueChange={chooseGrimoirePanelTab}
    >
      <TabList
        aria-label={GRIMOIRE_PANEL_COPY.tabs}
        appearance="folder"
        className="relative px-header-gutter"
      >
        {PANEL_TABS.map((tab) => (
          <Tab appearance="folder" value={tab} key={tab}>
            <Icon name={TAB_ICONS[tab]} />
            {GRIMOIRE_PANEL_COPY.tabNames[tab]}
          </Tab>
        ))}
      </TabList>
      {PANEL_TABS.map((tab) => (
        <Tabs.Panel
          className="min-w-0 flex-1 bg-field px-header-gutter pt-3 pb-6"
          keepMounted={true}
          hidden={selected !== tab}
          key={tab}
          value={tab}
        >
          {pages[tab]}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}

export { GrimoirePanelTabs };
