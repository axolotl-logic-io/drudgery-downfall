// Sample passages and tasks for tests and stories. Pass each value that the
// test asserts on, or that the story is about.

import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

// A task passage, unless the values give another type.
function samplePassage(
  values: Pick<Passage, "id" | "name"> & Partial<Passage>,
): Passage {
  return { type: "task", ...values };
}

// An open one-off task without a number, as from before tasks had numbers.
function sampleTask(values: Pick<Task, "id" | "text"> & Partial<Task>): Task {
  return {
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily",
    createdAt: new Date("2026-04-01T14:00:00Z"),
    ...values,
  };
}

export { samplePassage, sampleTask };
