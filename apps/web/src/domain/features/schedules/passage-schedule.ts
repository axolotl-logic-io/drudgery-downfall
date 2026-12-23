import { z } from "zod";
import {
  EVERY_DAY,
  LAST_CLOCK_MINUTE,
  SATURDAY,
  SCHEDULE_COLORS,
  SUNDAY,
} from "@/constants/features/schedules/schedules.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import type { PASSAGE_SCHEDULE_FIELDS } from "@/server/features/schedules/passage-schedule-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

type ScheduleColor = (typeof SCHEDULE_COLORS)[number];
const CLOCK_MINUTE = z.number().int().min(0).max(LAST_CLOCK_MINUTE);

function areUnique(values: readonly unknown[]): boolean {
  return new Set(values).size === values.length;
}

// A schedule as its form asks for it, and as the database saves it.
const SCHEDULE_REQUEST = z
  .object({
    days: z
      .array(z.number().int().min(SUNDAY).max(SATURDAY))
      .min(1)
      .max(EVERY_DAY.length)
      .refine(areUnique),
    startMinute: CLOCK_MINUTE,
    endMinute: CLOCK_MINUTE,
    color: z.literal(SCHEDULE_COLORS),
  })
  .refine(({ startMinute, endMinute }) => startMinute < endMinute, {
    path: ["endMinute"],
  });
type ScheduleRequest = z.infer<typeof SCHEDULE_REQUEST>;

// One of a passage's schedules, as its settings list it.
type PassageSchedule = Row<typeof PASSAGE_SCHEDULE_FIELDS>;

interface ScheduleTask {
  readonly id: string;
  readonly text: string;
  readonly checkedOff: boolean;
}

// One of a passage's stretches of time today.
type TodayHours = Pick<PassageSchedule, "id" | "startMinute" | "endMinute">;

// A passage scheduled on today's weekday: its stretches of time today in
// start order, the color of the earliest, and its tasks when it holds tasks.
interface TodayPassage {
  readonly grimoireId: GrimoireId;
  readonly passageId: string;
  readonly name: string;
  readonly type: PassageKind;
  readonly grimoire: string;
  readonly color: ScheduleColor;
  readonly hours: readonly TodayHours[];
  readonly tasks: readonly ScheduleTask[];
}

export type {
  PassageSchedule,
  ScheduleColor,
  ScheduleRequest,
  ScheduleTask,
  TodayPassage,
};
export { SCHEDULE_REQUEST };
