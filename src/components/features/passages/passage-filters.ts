import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

function shownTasks(passage: Passage, contents: readonly Task[]): Task[] {
  if (passage.type !== "task") {
    return [...contents];
  }
  return contents.filter(
    ({ checkedOff, recurring }) => !checkedOff || recurring,
  );
}

function shownCount(passage: Passage, tasks: readonly Task[]): number {
  if (passage.type === "task") {
    return tasks.filter(({ checkedOff }) => !checkedOff).length;
  }
  return tasks.length;
}

export { shownCount, shownTasks };
