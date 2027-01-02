"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useRef, useState } from "react";
import { z } from "zod";
import { SidePanel } from "@/web/base/side-panel.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Tab, TabList } from "@/web/base/tabs.tsx";
import { useHeaderPanelHost } from "@/web/features/site/header-panel-context.ts";
import { useIsWideScreen } from "@/web/shared/use-wide-screen.ts";

const FIGHT_PANEL_TAB = z.enum(["host", "timer"]);
type FightPanelTab = z.infer<typeof FIGHT_PANEL_TAB>;

function FightPanelTabs({
  pages,
  selected,
  onSelect,
}: {
  readonly pages: Readonly<Record<FightPanelTab, ReactNode>>;
  readonly selected: FightPanelTab;
  readonly onSelect: (tab: FightPanelTab) => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <Tabs.Root
      className="@container mx-0 mt-4 -mb-3 flex min-w-0 flex-1 flex-col"
      onValueChange={(value: unknown): void => {
        const tab = FIGHT_PANEL_TAB.safeParse(value).data;
        if (tab !== undefined) {
          onSelect(tab);
        }
      }}
      value={selected}
    >
      <TabList aria-label={t("skirmish.panel.tabs")} variant="folder">
        {FIGHT_PANEL_TAB.options.map((tab) => (
          <Tab key={tab} value={tab} variant="folder">
            {t(`skirmish.panel.tabNames.${tab}`)}
          </Tab>
        ))}
      </TabList>
      {FIGHT_PANEL_TAB.options.map((tab) => (
        <Tabs.Panel
          className="min-w-0 flex-1 bg-field px-header-gutter pt-4 pb-6"
          hidden={selected !== tab}
          keepMounted={true}
          key={tab}
          value={tab}
        >
          {pages[tab]}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}

/**
 * The page of a fight with its panel, which works as the essay's does. A host has tabs for the
 * fight and the timer. A guest has only the timer.
 */
function FightPanel({
  host,
  timer,
  children,
}: {
  /** What only the host can change. Leave it out for a guest. */
  readonly host?: ReactNode;
  readonly timer: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const isGuest = host === undefined;
  const triggerHost = useHeaderPanelHost();
  const isWide = useIsWideScreen();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<FightPanelTab>("host");

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <Stack className="flex-1" gap={6}>
        {children}
      </Stack>
      <SidePanel
        className="side-panel-essay side-panel-sidebar"
        dialogRef={dialogRef}
        labels={
          isGuest
            ? {
                panel: t("timer.panelLabel"),
                expand: t("timer.openPanel"),
                collapse: t("timer.closePanel"),
              }
            : {
                panel: t("skirmish.panel.label"),
                expand: t("skirmish.panel.open"),
                collapse: t("skirmish.panel.close"),
              }
        }
        onOpenChange={setOpen}
        open={open}
        side="right"
        trigger={{
          className: "side-panel-sidebar",
          host: triggerHost,
          icon: isGuest ? "hourglass" : "sidebar",
        }}
        wide={isWide}
      >
        {isGuest ? (
          timer
        ) : (
          <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
            <FightPanelTabs onSelect={setTab} pages={{ host, timer }} selected={tab} />
          </div>
        )}
      </SidePanel>
    </div>
  );
}

export { FightPanel };
