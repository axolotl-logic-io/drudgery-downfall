import type { ComponentProps, ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { OUTLINE_SECTION, TOOLS } from "#storybook/shared/essays.ts";
import { GOAL, GOALS } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { HOME } from "#storybook/shared/home-breadcrumb.ts";
import { click, opensConfirmation, opensDialog } from "#storybook/shared/open-dialog.ts";
import { CHAPTER_TWO, LIFE, THESIS } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { ownPanelPage } from "#storybook/shared/site-page.tsx";
import { t } from "#tests/shared/site-text.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";
import { PassageSettings } from "@/web/features/passages/passage-settings.tsx";

const SETTINGS = click("button", t("essay.settings"));
const MOVE = click("button", t("partMove.open"));

const NAME = CHAPTER_TWO.name ?? "";

/** The essay's page, with its settings where the site's header has them. */
function OutlinePage(): JSX.Element {
  return <GoalPage viewer={OWNER_ID} goal={THESIS_GOAL} section={OUTLINE_SECTION} />;
}

const meta = preview.meta({
  component: PassageSettings,
  decorators: [
    (Story: ComponentType): JSX.Element =>
      ownPanelPage(HOME, GOALS, GOAL, {
        label: NAME,
        action: (
          <div className="ms-auto shrink-0">
            <Story />
          </div>
        ),
      })(OutlinePage),
  ],
  parameters: { layout: "fullscreen" },
  args: {
    essay: { goalId: THESIS.id, essayId: CHAPTER_TWO.id },
    title: NAME,
    wordGoal: TOOLS.wordGoal,
    workDays: [1, 3, 5],
    goalName: THESIS.name,
    destinations: [LIFE],
  } satisfies ComponentProps<typeof PassageSettings>,
});

export const Settings = meta.story({ play: opensDialog(t("essay.settings"), SETTINGS) });

export const Move = meta.story({ play: opensDialog(t("partMove.title"), SETTINGS, MOVE) });

export const MoveWithoutOtherGoals = meta.story({
  args: { destinations: [] },
  play: opensDialog(t("partMove.title"), SETTINGS, MOVE),
});

export const Remove = meta.story({
  play: opensConfirmation(
    t("essay.removeTitle"),
    SETTINGS,
    click("button", t("essay.removeEssay")),
  ),
});
