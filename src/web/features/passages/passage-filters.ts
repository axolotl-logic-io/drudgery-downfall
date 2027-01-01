import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

/** Only a one-off task is ever done. A habit can always be done again. */
function isDone({ recurring, checkedOff }: Pick<Task, "recurring" | "checkedOff">): boolean {
  return checkedOff && !recurring;
}

function shownTasks({ type }: Pick<Passage, "type">, contents: readonly Task[]): Task[] {
  return type === "tally" ? [...contents] : contents.filter((task) => !isDone(task));
}

export { isDone, shownTasks };
