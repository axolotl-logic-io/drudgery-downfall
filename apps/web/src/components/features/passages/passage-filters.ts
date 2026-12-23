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

// How many tasks a pinned passage counts beside its name: a task passage's
// open tasks, else every task it shows.
function shownCount(passage: Passage, shown: readonly Task[]): number {
  if (passage.type === "task") {
    return shown.filter(({ checkedOff }) => !checkedOff).length;
  }
  return shown.length;
}

export { shownCount, shownTasks };
