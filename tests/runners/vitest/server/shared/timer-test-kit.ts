import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import {
  startCurrentTimer,
  stopCurrentTimer,
} from "@/server/features/timer/current-timer-writes.ts";

async function savedTimer(change: ReturnType<typeof startCurrentTimer>): Promise<CurrentTimer> {
  const result = await change;
  requireTestCondition(result.kind === "saved", "The timer did not change");
  return result.timer;
}

/** Starts a timer as the site does, and answers with what it saved. */
function startTimer(...request: Parameters<typeof startCurrentTimer>): Promise<CurrentTimer> {
  return savedTimer(startCurrentTimer(...request));
}

/** Stops a timer as the site does, and answers with what it saved. */
function stopTimer(...request: Parameters<typeof stopCurrentTimer>): Promise<CurrentTimer> {
  return savedTimer(stopCurrentTimer(...request));
}

export { startTimer, stopTimer };
