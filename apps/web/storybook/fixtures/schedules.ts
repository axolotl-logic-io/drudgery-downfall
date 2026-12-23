import {
  EVERY_DAY,
  FRIDAY,
  MONDAY,
} from "@/constants/features/schedules/schedules.ts";
import type { PassageSchedule } from "@/domain/features/schedules/passage-schedule.ts";

// A passage's two schedules: one on two weekdays, and one every day.
const SCHEDULES: PassageSchedule[] = [
  {
    id: "00000000-0000-4000-8000-000000000421",
    days: [MONDAY, FRIDAY],
    startMinute: 540,
    endMinute: 660,
    color: 0,
  },
  {
    id: "00000000-0000-4000-8000-000000000422",
    days: [...EVERY_DAY],
    startMinute: 1200,
    endMinute: 1260,
    color: 2,
  },
];

export { SCHEDULES };
