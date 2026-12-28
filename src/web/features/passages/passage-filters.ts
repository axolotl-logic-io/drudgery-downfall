import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

function shownTasks(passage: Passage, contents: readonly Task[]): Task[] {
  if (passage.type !== "task") {
    return [...contents];
  }
  return contents.filter(({ checkedOff }) => !checkedOff);
}

export { shownTasks };
