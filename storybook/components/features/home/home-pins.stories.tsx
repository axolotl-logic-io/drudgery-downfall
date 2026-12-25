import preview from "#.storybook/preview.tsx";
import { INBOX_TASKS } from "#storybook/shared/inbox.ts";
import { STREAK_PASSAGES } from "#storybook/shared/passages.ts";
import { STREAK_GRIMOIRES } from "#storybook/shared/streaks.ts";
import { TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { FightCard } from "@/components/features/fights/fight-card.tsx";
import { Vitals } from "@/components/features/health/vitals.tsx";
import { HomePins } from "@/components/features/home/home-pins.tsx";
import type { HomeWidgetView } from "@/components/features/home/home-widget-view.ts";
import { HomeInbox } from "@/components/features/inbox/home-inbox.tsx";
import { RecurringTasks } from "@/components/features/streaks/recurring-tasks.tsx";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { FIGHT_ID } from "@/domain/features/fights/fight.ts";
import type { HomePin, HomeWidget } from "@/domain/features/home/home-pins.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { awakeTasks } from "@/rules/features/inbox/inbox.ts";

const CHECKING_OFF_STEPS = 40;
const EXPERIENCE = experienceOf(
  { ...NO_EVENTS, "checking-off": CHECKING_OFF_STEPS },
  0,
);

// Each widget as Home fills it.
const WIDGETS: Readonly<Record<HomeWidget, HomeWidgetView>> = {
  vitals: {
    detail: HEALTH_COPY.circle(EXPERIENCE.circle),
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
    detail: HOME_COPY.taskCount(
      STREAK_GRIMOIRES.flatMap(({ tasks }) => tasks).length,
    ),
    body: (
      <RecurringTasks
        grimoires={STREAK_GRIMOIRES}
        taskPassages={STREAK_PASSAGES}
      />
    ),
  },
  inbox: {
    detail: HOME_COPY.taskCount(awakeTasks(INBOX_TASKS).length),
    body: <HomeInbox tasks={INBOX_TASKS} />,
  },
};

const DEFAULT_PINS: readonly HomePin[] = [
  { id: "vitals", row: 0 },
  { id: "fight", row: 0 },
  { id: "recurring", row: 1 },
  { id: "inbox", row: 2 },
];

const meta = preview.meta({
  component: HomePins,
  parameters: {
    layout: "padded",
  },
  args: {
    widgets: WIDGETS,
  },
});

export const PinnedDashboard = meta.story({
  args: {
    savedPins: DEFAULT_PINS,
  },
});

export const NothingPinned = meta.story({
  args: {
    savedPins: [],
  },
});
