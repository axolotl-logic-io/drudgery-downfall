import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";

function samplePassage(values: Pick<Passage, "id" | "name"> & Partial<Passage>): Passage {
  return { type: "task", ...values };
}

function sampleTask(values: Pick<Task, "id" | "text"> & Partial<Task>): Task {
  return {
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    days: [...EVERY_DAY],
    aimTimes: 1,
    cadence: "daily",
    timesToday: 0,
    timesInPeriod: 0,
    label: null,
    createdAt: new Date("2026-04-01T14:00:00Z"),
    ...values,
  };
}

export { samplePassage, sampleTask };
