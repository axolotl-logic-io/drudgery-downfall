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

/** The last three days, and Snooze in each item's menu. */
export const OnPhone = meta.story({
  args: { fight: SKIRMISH_IN_PROGRESS },
  globals: { viewport: { value: "phone" } },
});

/** The heart is empty, and only the potion that fills it again has a button. */
export const WithoutHealth = meta.story({ args: { activity: { ...ACTIVITY, health: 0 } } });

/** Long names wrap, and leave the days in their columns. */
export const WithLongNames = meta.story({
  args: {
    fight: SKIRMISH_IN_PROGRESS,
    home: {
      ...HOME,
      goals: HOME.goals.map((goal) => ({
        ...goal,
        name: `${goal.name}: everything that I want to finish before the summer begins`,
      })),
      tasks: HOME.tasks.map((task) => ({
        ...task,
        text: `${task.text}, and write down what went well and what I want to change next time`,
      })),
    },
  },
});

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
