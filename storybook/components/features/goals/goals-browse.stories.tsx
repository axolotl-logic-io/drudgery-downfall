import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/goal-entries.ts";
import { FOLIOS, GOAL_PINS } from "#storybook/shared/goal-folios.ts";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { GoalsBrowse } from "@/web/features/goals/goals-browse.tsx";

const meta = preview.meta({
  component: GoalsBrowse,
  args: {
    entries: ENTRIES,
    savedPins: GOAL_PINS,
    folios: FOLIOS,
  },
});

export const Pinned = meta.story({});

export const NothingPinned = meta.story({ args: { savedPins: [] } });

export const WithDeleted = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: t("goalsPage.showDeleted") }));
    await canvas.findByRole("button", {
      name: t("goalsPage.hideDeleted"),
    });
  },
});
