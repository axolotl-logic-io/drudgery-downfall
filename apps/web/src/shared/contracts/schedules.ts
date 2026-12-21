// Passage schedules as the header, Home and the passage settings share
// them. The browser imports this module, so it imports nothing server-only.
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { PassageKind } from "@/shared/domain/passages/passage.ts";
import type {
  ScheduleColor,
  ScheduleRequest,
} from "@/shared/domain/schedules/passage-schedule.ts";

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

export type { PassageSchedule, ScheduleTask, TodayHours, TodayPassage };
