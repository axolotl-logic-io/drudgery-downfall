import preview from "#.storybook/preview.tsx";
import { essaySection, OUTLINE, OUTLINE_SECTION } from "#storybook/shared/essays.ts";
import { essayPage } from "#storybook/shared/goal-page.ts";
import { THESIS_GOAL } from "#storybook/shared/goals.ts";
import { click, opensDialog } from "#storybook/shared/open-dialog.ts";
import { CHAPTER_TWO } from "#storybook/shared/passages.ts";
import { OWNER_ID } from "#storybook/shared/people.ts";
import { stopClock, WORKING } from "#storybook/shared/timer.ts";
import { withTimer } from "#storybook/shared/with-timer.tsx";
import { t } from "#tests/shared/site-text.ts";
import { GoalPage } from "@/web/features/goals/goal-page.tsx";

/** The browser keeps the chosen tab, so each story chooses its own. */
function opensTab(tab: "essay" | "notes" | "timer"): ReturnType<typeof opensDialog> {
  return opensDialog(
    t("essayPanel.label"),
    click("button", t("essayPanel.open")),
    click("tab", t(`essayPanel.tabNames.${tab}`)),
  );
}

const meta = preview.meta({
  component: GoalPage,
  decorators: [essayPage(CHAPTER_TWO), withTimer(WORKING)],
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: {
    viewer: OWNER_ID,
    goal: THESIS_GOAL,
    section: OUTLINE_SECTION,
  },
});

export const Essay = meta.story({ play: opensTab("essay") });

export const Notes = meta.story({ play: opensTab("notes") });

export const WithoutNotes = meta.story({
  args: { section: essaySection({ kind: "outline", outline: OUTLINE }, []) },
  play: opensTab("notes"),
});

export const Timer = meta.story({ play: opensTab("timer") });
