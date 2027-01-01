import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { TODAY } from "#storybook/shared/passages.ts";
import { HabitSquare } from "@/web/features/streaks/habit-square.tsx";

const meta = preview.meta({
  component: HabitSquare,
  args: {
    text: "Draft 300 words",
    date: TODAY,
    mark: "done",
    times: 1,
    onAdd: fn(),
  },
});

export const Done = meta.story({});

export const DoneThreeTimes = meta.story({ args: { times: 3 } });

export const Missed = meta.story({ args: { mark: "missed", times: 0 } });

export const PendingToday = meta.story({ args: { mark: "pending", times: 0 } });

export const BeforeHabitAdded = meta.story({ args: { mark: "unadded", times: 0 } });

export const NotOneOfItsDays = meta.story({ args: { mark: "unscheduled", times: 0 } });
