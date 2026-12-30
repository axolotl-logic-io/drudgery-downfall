import type { ComponentProps } from "react";
import preview from "#.storybook/preview.tsx";
import { CONSISTENCY } from "#storybook/shared/consistency.ts";
import { INBOX_TASKS, PARTLY_SNOOZED_TASKS } from "#storybook/shared/inbox.ts";
import { MOVE_GRIMOIRES, STREAK_PASSAGES } from "#storybook/shared/passages.ts";
import { STREAK_GRIMOIRES } from "#storybook/shared/streaks.ts";
import { TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { FIGHT_ID } from "@/domain/features/fights/fight.ts";
import type { HomePin, HomeWidget } from "@/domain/features/home/home-pins.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { FightCard } from "@/web/features/fights/fight-card.tsx";
import { Vitals } from "@/web/features/health/vitals.tsx";
import { HomePins } from "@/web/features/home/home-pins.tsx";
import type { HomeWidgetView } from "@/web/features/home/home-widget-view.ts";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import {
  InboxTasks,
  UnsnoozeTasks,
} from "@/web/features/inbox/inbox-tasks.tsx";
import { ConsistencyMonitor } from "@/web/features/streaks/consistency-monitor.tsx";
import { RecurringTasks } from "@/web/features/streaks/recurring-tasks.tsx";

const CHECKING_OFF_STEPS = 40;
const EXPERIENCE = experienceOf(
  { ...NO_EVENTS, "checking-off": CHECKING_OFF_STEPS },
  0,
);

const WIDGETS: Readonly<Record<HomeWidget, HomeWidgetView>> = {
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
            id: FIGHT_ID.parse("11111111-1111-4111-8111-111111111112"),
            monster: TROGLODYTE,
            hitPointsLeft: 9.5,
          },
          result: undefined,
          needsHealing: false,
        }}
      />
    ),
  },
  recurring: {
    detail: t("taskWords.taskCount", {
      count: STREAK_GRIMOIRES.flatMap(({ tasks }) => tasks).length,
    }),
    body: (
      <RecurringTasks
        grimoires={STREAK_GRIMOIRES}
        taskPassages={STREAK_PASSAGES}
      />
    ),
  },
  consistency: {
    detail: undefined,
    body: <ConsistencyMonitor tasks={CONSISTENCY} />,
  },
  inbox: {
    detail: <UnsnoozeTasks />,
    body: <HomeInbox moveGrimoires={MOVE_GRIMOIRES} />,
  },
};

const DEFAULT_PINS: readonly HomePin[] = [
  { id: "vitals", row: 0 },
  { id: "fight", row: 0 },
  { id: "recurring", row: 1 },
  { id: "consistency", row: 2 },
  { id: "inbox", row: 3 },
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
    <InboxTasks tasks={INBOX_TASKS}>
      <HomePins {...args} />
    </InboxTasks>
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
    <InboxTasks tasks={PARTLY_SNOOZED_TASKS}>
      <HomePins {...args} />
    </InboxTasks>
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
