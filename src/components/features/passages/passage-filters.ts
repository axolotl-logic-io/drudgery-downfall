import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

// Pinned passages show open tasks and recurring tasks checked off in their
// current period, and all tasks in other passage kinds.
function shownTasks(passage: Passage, contents: readonly Task[]): Task[] {
  if (passage.type !== "task") {
    return [...contents];
  }
  return contents.filter(
    ({ checkedOff, recurring }) => !checkedOff || recurring,
  );
}

// How many of its tasks a passage counts beside its name: a task passage's open
// tasks, else all of them.
function shownCount(passage: Passage, tasks: readonly Task[]): number {
  if (passage.type === "task") {
    return tasks.filter(({ checkedOff }) => !checkedOff).length;
  }
  return tasks.length;
}

export { shownCount, shownTasks };
