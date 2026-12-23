import type { ScheduleColor } from "@/domain/features/schedules/passage-schedule.ts";
import { SCHEDULE_COLORS } from "@/shared/constants/schedules.ts";

// Cycle through the colors by the number of schedules the passage has.
function scheduleColor(count: number): ScheduleColor {
  return SCHEDULE_COLORS[count % SCHEDULE_COLORS.length] ?? SCHEDULE_COLORS[0];
}

export { scheduleColor };
