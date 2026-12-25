"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { Tab, TabList } from "@/components/base/tabs.tsx";
import { GRIMOIRE_PANEL_COPY } from "@/copy/features/grimoires/grimoire-panel.ts";
import {
  GRIMOIRE_PANEL_TAB,
  type GrimoirePanelTab,
  selectGrimoirePanelTab,
  useGrimoirePanelTab,
} from "@/hooks/features/grimoires/use-grimoire-panel-tab.ts";

const TAB_ICONS = {
  essay: "list-essay",
  notes: "pencil",
  timer: "hourglass",
} as const;

function GrimoirePanelTabs({
  pages,
}: {
  readonly pages: Readonly<Record<GrimoirePanelTab, ReactNode>>;
}): JSX.Element {
  const selected = useGrimoirePanelTab();
  return (
    <Tabs.Root
      className="@container mx-0 mt-4 -mb-3 flex min-w-0 flex-1 flex-col"
      value={selected}
      onValueChange={selectGrimoirePanelTab}
    >
      <TabList aria-label={GRIMOIRE_PANEL_COPY.tabs} variant="folder">
        {GRIMOIRE_PANEL_TAB.options.map((tab) => (
          <Tab variant="folder" value={tab} key={tab}>
            <Icon name={TAB_ICONS[tab]} />
            {GRIMOIRE_PANEL_COPY.tabNames[tab]}
          </Tab>
        ))}
      </TabList>
      {GRIMOIRE_PANEL_TAB.options.map((tab) => (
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
