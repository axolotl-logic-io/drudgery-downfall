import { TestRunner } from "vitest";
import {
  createSubprocesses,
  type Subprocesses,
} from "#scripts/subprocesses.mts";

function subprocesses(): Subprocesses {
  // Vitest's current test is worker-wide, so concurrent tests could take each
  // other's deadlines.
  const task = TestRunner.getCurrentTest();
  if (task === undefined || task.concurrent === true) {
    throw new Error(
      "Use subprocesses inside a sequential Vitest test or its per-test hook.",
    );
  }
  return createSubprocesses(task);
}

export type { SubprocessResult } from "#scripts/subprocesses.mts";
export { subprocesses };
