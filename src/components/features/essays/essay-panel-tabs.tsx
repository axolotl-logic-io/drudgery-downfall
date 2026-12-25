"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/base/icon.tsx";
import { Tab, TabList } from "@/components/base/tabs.tsx";
import {
  ESSAY_PANEL_TAB,
  type EssayPanelTab,
  selectEssayPanelTab,
  useEssayPanelTab,
} from "@/hooks/features/essays/use-essay-panel-tab.ts";

const TAB_ICONS = {
  essay: "list-essay",
  notes: "pencil",
  timer: "hourglass",
} as const;

function EssayPanelTabs({
  pages,
}: {
  readonly pages: Readonly<Record<EssayPanelTab, ReactNode>>;
}): JSX.Element {
  const t = useTranslations();
  const selected = useEssayPanelTab();
  return (
    <Tabs.Root
      className="@container mx-0 mt-4 -mb-3 flex min-w-0 flex-1 flex-col"
      value={selected}
      onValueChange={selectEssayPanelTab}
    >
      <TabList aria-label={t("essayPanel.tabs")} variant="folder">
        {ESSAY_PANEL_TAB.options.map((tab) => (
          <Tab variant="folder" value={tab} key={tab}>
            <Icon name={TAB_ICONS[tab]} />
            {t(`essayPanel.tabNames.${tab}`)}
          </Tab>
        ))}
      </TabList>
      {ESSAY_PANEL_TAB.options.map((tab) => (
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

export { EssayPanelTabs };
