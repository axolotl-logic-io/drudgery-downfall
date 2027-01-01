import preview from "#.storybook/preview.tsx";
import { HABIT_GOALS } from "#storybook/shared/home.ts";
import { STREAK_PASSAGES } from "#storybook/shared/passages.ts";
import {
  CORRESPONDENCE_VIEW,
  GUEST,
  HOST,
  LONG_NAME_VIEW,
  ON_BREAK_VIEW,
  SKIRMISH_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { SKIRMISH_WIDGET } from "@/domain/features/skirmishes/skirmish-pins.ts";
import { LiveSkirmish } from "@/web/features/skirmishes/live-skirmish.tsx";
import { HabitsWidget } from "@/web/features/streaks/habits-widget.tsx";

const meta = preview.meta({
  component: LiveSkirmish,
  beforeEach: stopClock,
  args: {
    initial: SKIRMISH_VIEW,
    viewer: HOST,
    activity: { health: 85, potions: { healing: 2, resurrection: 1 } },
    savedPins: SKIRMISH_WIDGET.options.map((id, row) => ({ id, row })),
    tasks: { body: <HabitsWidget goals={HABIT_GOALS} taskPassages={STREAK_PASSAGES} /> },
  },
});

export const Working = meta.story({});

export const OnBreak = meta.story({ args: { initial: ON_BREAK_VIEW } });

export const Correspondence = meta.story({ args: { initial: CORRESPONDENCE_VIEW } });

export const AsGuest = meta.story({ args: { viewer: GUEST } });

export const LongName = meta.story({ args: { initial: LONG_NAME_VIEW, viewer: GUEST } });

export const NothingPinned = meta.story({ args: { savedPins: [] } });
