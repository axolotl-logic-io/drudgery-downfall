import { z } from "zod";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageKind } from "@/shared/domain/passages/passage.ts";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
  SATURDAY,
  SUNDAY,
} from "./schedule-hours.ts";

// A passage's schedule: the weekdays and hours it takes place, and the
// header color it gives while it does. A passage can have several.

const SCHEDULE_COLORS = [0, 1, 2] as const;
type ScheduleColor = (typeof SCHEDULE_COLORS)[number];
const CLOCK_MINUTE = z.number().int().min(0).max(LAST_CLOCK_MINUTE);

function unique(values: readonly unknown[]): boolean {
  return new Set(values).size === values.length;
}

// A schedule as its form asks for it, and as the store saves it.
const SCHEDULE_REQUEST = z
  .object({
    days: z
      .array(z.number().int().min(SUNDAY).max(SATURDAY))
      .min(1)
      .max(EVERY_DAY.length)
      .refine(unique),
    startMinute: CLOCK_MINUTE,
    endMinute: CLOCK_MINUTE,
    color: z.literal(SCHEDULE_COLORS),
  })
  .refine(({ startMinute, endMinute }) => startMinute < endMinute, {
    path: ["endMinute"],
  });
type ScheduleRequest = z.infer<typeof SCHEDULE_REQUEST>;

// One of a passage's schedules, as its settings list it.
type PassageSchedule = ScheduleRequest & { readonly id: string };

interface ScheduleTask {
  readonly id: string;
  readonly text: string;
  readonly checkedOff: boolean;
}

// One of a passage's stretches of time today.
interface TodayHours {
  readonly id: string;
  readonly startMinute: number;
  readonly endMinute: number;
}

// A passage scheduled on today's weekday: its stretches of time today in
// start order, the color of the earliest, and its tasks when it holds tasks.
interface TodayPassage {
  readonly questId: GrimoireId;
  readonly listId: string;
  readonly name: string;
  readonly type: PassageKind;
  readonly grimoire: string;
  readonly color: ScheduleColor;
  readonly hours: readonly TodayHours[];
  readonly tasks: readonly ScheduleTask[];
}

// Cycle through the colors by the number of schedules the passage has.
function scheduleColor(count: number): ScheduleColor {
  return SCHEDULE_COLORS[count % SCHEDULE_COLORS.length] ?? SCHEDULE_COLORS[0];
}

export type {
  PassageSchedule,
  ScheduleColor,
  ScheduleRequest,
  ScheduleTask,
  TodayPassage,
};
export { SCHEDULE_COLORS, SCHEDULE_REQUEST, scheduleColor };
