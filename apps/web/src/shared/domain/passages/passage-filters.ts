import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";

// Pinned passages show open tasks and recurring tasks checked off in their
// current period, and all tasks in other passage kinds.
function shownItems(list: Passage, contents: readonly Task[]): Task[] {
  if (list.type !== "task") {
    return [...contents];
  }
  return contents.filter(
    ({ checkedOff, recurring }) => !checkedOff || recurring,
  );
}

// How many tasks a pinned passage counts beside its name: a task passage's
// open tasks, else every task it shows.
function shownCount(list: Passage, shown: readonly Task[]): number {
  if (list.type === "task") {
    return shown.filter(({ checkedOff }) => !checkedOff).length;
  }
  return shown.length;
}

export { shownCount, shownItems };
