import type { Task } from "@/domain/features/passages/task.ts";

/** Only a one-off task is ever done. A habit can always be done again. */
function isDone({ recurring, checkedOff }: Pick<Task, "recurring" | "checkedOff">): boolean {
  return checkedOff && !recurring;
}

function shownTasks(contents: readonly Task[]): Task[] {
  return contents.filter((task) => !isDone(task));
}

export { isDone, shownTasks };
