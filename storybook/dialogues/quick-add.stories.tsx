import type { ComponentProps, ComponentType, JSX } from "react";
import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ACTIVITY, HOME } from "#storybook/shared/home.ts";
import { click, opensDialog, write } from "#storybook/shared/open-dialog.ts";
import {
  HABITS,
  LIFE,
  LIFE_HABITS,
  LIFE_TASKS,
  TASKS,
  THESIS,
} from "#storybook/shared/passages.ts";
import { signedInPage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import type { QuickAddGoal } from "@/domain/features/quick-add/quick-add.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";
import { QuickAdd } from "@/web/features/quick-add/quick-add.tsx";
import { HomePlaces } from "@/web/features/site/home-places.tsx";
import { SiteLinks } from "@/web/features/site/page-header.tsx";
import { SitePanel } from "@/web/features/site/site-panel.tsx";

const GOALS: readonly QuickAddGoal[] = [
  {
    ...THESIS,
    passages: [
      { ...HABITS, type: "habit" },
      { ...TASKS, type: "task" },
    ],
  },
  {
    ...LIFE,
    passages: [
      { ...LIFE_HABITS, type: "habit" },
      { ...LIFE_TASKS, type: "task" },
    ],
  },
];

const OPEN = [click("button", t("sitePanel.title")), click("button", t("quickAdd.panelItem"))];
const TO_GOAL = [
  ...OPEN,
  write(t("quickAdd.text"), "Ask for a reading list"),
  click("button", t("quickAdd.toGoal")),
];
const TO_COLLECTION = [...TO_GOAL, click("button", t("quickAdd.toCollection"))];

function offer(goals: readonly QuickAddGoal[]): ComponentProps<typeof QuickAdd>["loadAction"] {
  return () => Promise.resolve({ kind: "saved", goals });
}

function Home(): JSX.Element {
  return <HomePage activity={{ ...ACTIVITY, skirmish: undefined }} fight={undefined} home={HOME} />;
}

const meta = preview.meta({
  component: QuickAdd,
  decorators: [
    (Story: ComponentType): JSX.Element =>
      signedInPage(<HomePlaces />, {
        panel: <SitePanel links={<SiteLinks signedIn={true} quickAdd={<Story />} />} />,
      })(Home),
  ],
  parameters: { layout: "fullscreen" },
  args: {
    loadAction: offer(GOALS),
    saveAction: fn(),
  },
});

export const WriteText = meta.story({ play: opensDialog(t("quickAdd.heading"), ...OPEN) });

export const ChooseGoal = meta.story({ play: opensDialog(t("quickAdd.heading"), ...TO_GOAL) });

export const ChooseCollection = meta.story({
  play: opensDialog(t("quickAdd.heading"), ...TO_COLLECTION),
});

export const WithoutGoals = meta.story({
  args: { loadAction: offer([]) },
  play: opensDialog(t("quickAdd.heading"), ...OPEN),
});
