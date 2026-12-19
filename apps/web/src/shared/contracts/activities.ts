// Activities as the header, Home and the Schedule passage's editor share
// them. The browser imports this module, so it imports nothing server-only.
import type { ActivityPlan } from "@/shared/domain/activities/activity-plan.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";

// An activity in one of the user's Schedule passages: its spell's id and
// text, and its plan.
type ScheduledActivity = ActivityPlan & {
  readonly id: string;
  readonly name: string;
};

// A task passage an activity can link, with the tasks it can link in it.
interface ActivityChoice {
  readonly id: string;
  readonly name: string;
  readonly grimoire: string;
  readonly tasks: readonly { readonly id: string; readonly text: string }[];
}

interface ActivityTask {
  readonly id: string;
  readonly text: string;
  readonly checkedOff: boolean;
  readonly passage: string;
  readonly grimoire: string;
  readonly questId: GrimoireId;
  readonly listId: string;
}

interface TodayActivity {
  readonly id: string;
  readonly name: string;
  readonly color: ActivityPlan["color"];
  readonly startMinute: number;
  readonly endMinute: number;
  readonly tasks: readonly ActivityTask[];
}

export type { ActivityChoice, ActivityTask, ScheduledActivity, TodayActivity };
