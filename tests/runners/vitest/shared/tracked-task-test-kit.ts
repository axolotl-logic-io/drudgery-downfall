import {
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { samplePassage } from "#tests/shared/passage-test-kit.ts";
import type { TrackedTask } from "@/domain/features/streaks/streaks.ts";

const ID_DIGITS = 12;
const TASKS = samplePassage({ id: samplePassageId(), name: "Tasks" });

function sampleTrackedTask(
  values: Omit<TrackedTask, "id" | "passage" | "recurringSince">,
): TrackedTask {
  return {
    id: sampleTaskId(
      `00000000-0000-4000-8000-${String(values.number).padStart(ID_DIGITS, "0")}`,
    ),
    passage: TASKS,
    recurringSince: values.createdAt,
    ...values,
  };
}

export { sampleTrackedTask };
