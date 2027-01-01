import type { ComponentProps } from "react";
import preview from "#.storybook/preview.tsx";
import {
  CONSISTENCY,
  GOAL_SUMMARIES,
  HABIT_GOALS,
  INBOX_ITEMS,
  PARTLY_SNOOZED_ITEMS,
} from "#storybook/shared/home.ts";
import { MOVE_GOALS, STREAK_PASSAGES } from "#storybook/shared/passages.ts";
import { SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { HomePin, HomeWidget } from "@/domain/features/home/home-pins.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { FightCard } from "@/web/features/fights/fight-card.tsx";
import { GoalsWidget } from "@/web/features/goals/goals-widget.tsx";
import { Vitals } from "@/web/features/health/vitals.tsx";
import { HomePins } from "@/web/features/home/home-pins.tsx";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import { InboxCount, InboxItems } from "@/web/features/inbox/inbox-items.tsx";
import type { WidgetView } from "@/web/features/pins/widget-pins.tsx";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";
import { HabitsWidget } from "@/web/features/streaks/habits-widget.tsx";

const CHECKING_OFF_STEPS = 40;
const EXPERIENCE = experienceOf({ ...NO_EVENTS, "checking-off": CHECKING_OFF_STEPS }, 0);

const WIDGETS: Readonly<Record<HomeWidget, WidgetView>> = {
  vitals: {
    detail: t("health.circle", { circle: EXPERIENCE.circle }),
    body: <Vitals experience={EXPERIENCE} health={MAX_HEALTH} />,
  },
  fight: {
    detail: TROGLODYTE.name,
    body: (
      <FightCard
        view={{
          fight: {
            ...SKIRMISH_IN_PROGRESS,
            mode: "correspondence",
            monster: TROGLODYTE,
            hitPointsLeft: 9.5,
            fighterCount: 1,
          },
          finished: undefined,
          needsHealing: false,
        }}
      />
    ),
  },
  goals: { detail: undefined, body: <GoalsWidget goals={GOAL_SUMMARIES} /> },
  recurring: {
    detail: t("habitWords.taskCount", {
      count: HABIT_GOALS.flatMap(({ habits }) => habits).length,
    }),
    body: <HabitsWidget goals={HABIT_GOALS} taskPassages={STREAK_PASSAGES} />,
  },
  consistency: {
    body: <ConsistencyMonitor goals={CONSISTENCY} />,
  },
  inbox: {
    detail: <InboxCount />,
    body: <HomeInbox moveGoals={MOVE_GOALS} />,
  },
};

const DEFAULT_PINS: readonly HomePin[] = [
  { id: "vitals", row: 0 },
  { id: "fight", row: 0 },
  { id: "goals", row: 1 },
  { id: "recurring", row: 2 },
  { id: "consistency", row: 3 },
  { id: "inbox", row: 4 },
];

const meta = preview.meta({
  component: HomePins,
  parameters: {
    layout: "padded",
  },
  args: {
    widgets: WIDGETS,
  },
  render: (args: ComponentProps<typeof HomePins>) => (
    <InboxItems items={INBOX_ITEMS}>
      <HomePins {...args} />
    </InboxItems>
  ),
});

export const PinnedDashboard = meta.story({
  args: {
    savedPins: DEFAULT_PINS,
  },
});

export const SomeSnoozed = meta.story({
  args: {
    savedPins: [{ id: "inbox", row: 0 }],
  },
  render: (args: ComponentProps<typeof HomePins>) => (
    <InboxItems items={PARTLY_SNOOZED_ITEMS}>
      <HomePins {...args} />
    </InboxItems>
  ),
});

export const SomeSnoozedOnPhone = SomeSnoozed.extend({
  globals: { viewport: { value: "phone", isRotated: false } },
});

export const NothingPinned = meta.story({
  args: {
    savedPins: [],
  },
});
