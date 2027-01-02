import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { ACTIVITY, HOME, NEW_HOME } from "#storybook/shared/home.ts";
import { QUICK_ADD_GOALS } from "#storybook/shared/quick-add.ts";
import { signedInPage } from "#storybook/shared/site-page.tsx";
import { SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { listQuickAddGoalsAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";
import { HomePlaces } from "@/web/features/site/home-places.tsx";

const meta = preview.meta({
  component: HomePage,
  decorators: [signedInPage(<HomePlaces />)],
  parameters: { layout: "fullscreen" },
  args: { activity: ACTIVITY, fight: undefined, home: HOME },
  beforeEach: (): void => {
    mocked(listQuickAddGoalsAction).mockResolvedValue({ kind: "saved", goals: QUICK_ADD_GOALS });
  },
});

export const Default = meta.story({});

export const DuringFight = meta.story({ args: { fight: SKIRMISH_IN_PROGRESS } });

/** The button that brings the snoozed items back shows only here. */
export const WithSnoozedItems = meta.story({
  args: { home: { ...HOME, snoozes: HOME.tasks.slice(0, 2).map(({ id }) => ({ id })) } },
});

/** A new account, which can't add a subgoal before it has a goal. */
export const WithoutGoals = meta.story({
  args: {
    activity: {
      health: MAX_HEALTH,
      potions: { healing: 0, resurrection: 0 },
    },
    home: NEW_HOME,
  },
});
