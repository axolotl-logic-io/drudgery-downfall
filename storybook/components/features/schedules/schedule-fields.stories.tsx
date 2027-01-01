import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { ScheduleFields } from "@/web/features/schedules/schedule-fields.tsx";

const meta = preview.meta({
  component: ScheduleFields,
  args: {
    kind: "habit",
    schedule: { days: [1, 3, 5], aim: { times: 2, cadence: "weekly" } },
    onChange: fn(),
  },
});

export const Habit = meta.story({});

export const Task = meta.story({ args: { kind: "task", schedule: { days: EVERY_DAY } } });

export const TallyWithoutDays = meta.story({ args: { kind: "tally", schedule: { days: [] } } });

export const Disabled = meta.story({ args: { disabled: true } });
