"use client";

import { Tabs } from "radix-ui";
import type { JSX, ReactNode } from "react";
import {
  type QuestPanelTab,
  selectQuestPanelTab,
  useQuestPanelTab,
} from "@/components/quest-panel-tab.ts";
import { FOLDER_TAB_CLASSES } from "@/components/ui/folder-tab-classes.ts";
import { Icon } from "@/components/ui/icon.tsx";
import { QUEST_SIDEBAR_COPY } from "@/ui/copy/quest-sidebar.ts";

const TAB_ICONS = {
  essay: "list-essay",
  timer: "hourglass",
} as const;

const PANEL_TABS: readonly QuestPanelTab[] = ["essay", "timer"];

function QuestPanelTabs({
  pages,
}: {
  readonly pages: Readonly<Record<QuestPanelTab, ReactNode>>;
}): JSX.Element {
  const selected = useQuestPanelTab();
  return (
    <Tabs.Root
      className="@container -mx-(--header-gutter) mx-0 mt-4 -mb-3 flex min-w-0 flex-1 flex-col"
      value={selected}
      onValueChange={selectQuestPanelTab}
    >
      <Tabs.List
        aria-label={QUEST_SIDEBAR_COPY.tabs}
        className="relative z-2 grid auto-cols-fr grid-flow-col items-end gap-1 px-(--header-gutter)"
      >
        {PANEL_TABS.map((tab) => (
          <Tabs.Trigger
            className={`min-w-0 justify-center gap-1.5 px-1 text-sm data-[state=active]:bg-field ${FOLDER_TAB_CLASSES}`}
            value={tab}
            key={tab}
          >
            <Icon name={TAB_ICONS[tab]} />
            {QUEST_SIDEBAR_COPY.tabNames[tab]}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {PANEL_TABS.map((tab) => (
        <Tabs.Content
          className="relative z-1 min-w-0 flex-1 border-line border-t bg-field px-(--header-gutter) pt-3 pb-6"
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

export { QuestPanelTabs };
