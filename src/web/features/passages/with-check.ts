import type { Task } from "@/domain/features/passages/task.ts";
import { withTime } from "@/rules/features/schedules/schedule.ts";

type Checkable = Pick<
  Task,
  "id" | "checkedOff" | "recurring" | "aimTimes" | "timesToday" | "timesInPeriod"
>;

/** The items after someone checks off a task, or does a habit once more. */
function withCheck<Item extends Checkable>(
  tasks: readonly Item[],
  { id, checkedOff }: Pick<Checkable, "id" | "checkedOff">,
): readonly Item[] {
  return tasks.map((task) => {
    if (task.id !== id) {
      return task;
    }
    return task.recurring
      ? withTime(task, { isAdded: checkedOff, isToday: true })
      : { ...task, checkedOff };
  });
}

export { withCheck };
