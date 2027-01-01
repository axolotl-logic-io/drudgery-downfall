import { z } from "zod";
import { PASSAGE_ID, type Passage, type PassageId } from "@/domain/features/passages/passage.ts";
import { TASK_ID, type Task, type TaskId } from "@/domain/features/passages/task.ts";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { MarkChange } from "@/domain/features/streaks/streaks.ts";
import { GOAL_ID, type GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { USUAL_PLACE_FIELDS } from "@/server/features/inbox/usual-order-reads.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";

const SNOOZE_CHANGE = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("snooze"), goalId: GOAL_ID, id: TASK_ID, snoozed: z.boolean() }),
  z.object({
    kind: z.literal("snooze-passage"),
    goalId: GOAL_ID,
    id: PASSAGE_ID,
    snoozed: z.boolean(),
  }),
  z.object({ kind: z.literal("unsnooze-all") }),
]);

type SnoozeChange = z.infer<typeof SNOOZE_CHANGE>;

/** What someone did in the Inbox, before the server saves it. */
type InboxChange =
  | SnoozeChange
  | { readonly kind: "check"; readonly id: TaskId }
  /** `done` is false when someone takes back one time of a habit. */
  | ({ readonly kind: "mark"; readonly id: TaskId } & Omit<MarkChange, "number">);

type UsualPlace = Row<typeof USUAL_PLACE_FIELDS>;

interface InboxPlace {
  readonly goal: { readonly id: GoalId; readonly name: string };
  readonly passage: Passage;
  /** Today in the goal's time zone. */
  readonly today: LocalDate;
  readonly snoozed: boolean;
}

/** A habit stays in the Inbox when it isn't due, with its last seven days. */
interface InboxHabit extends InboxPlace, HabitRecord {
  readonly kind: "habit";
  readonly id: TaskId;
}

interface InboxTask extends InboxPlace {
  readonly kind: "task";
  readonly id: TaskId;
  readonly task: Task;
}

interface InboxPart extends InboxPlace {
  readonly kind: "essay";
  readonly id: PassageId;
}

type InboxItem = InboxHabit | InboxTask | InboxPart;

export type { InboxChange, InboxHabit, InboxItem, InboxPart, InboxTask, SnoozeChange, UsualPlace };
export { SNOOZE_CHANGE };
