import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import { printNote } from "@/cli/base/output.ts";
import { hasCode } from "@/shared/has-code.ts";

const STOP_TIMEOUT_MS = 15_000;
const CHECK_INTERVAL_MS = 100;
const ONLY_CHECK = 0;

/** Returns whether the group still has a process. */
function signalGroup(group: number, signal: NodeJS.Signals | typeof ONLY_CHECK): boolean {
  try {
    process.kill(-group, signal);
    return true;
  } catch (error) {
    if (hasCode(error, "ESRCH")) {
      return false;
    }
    // macOS refuses to signal a group whose last processes are ending.
    if (hasCode(error, "EPERM")) {
      return true;
    }
    throw error;
  }
}

/**
 * Asks every process in a group to stop, and waits for the last one. The
 * group's first process can end before the ones that clean up.
 */
async function stopGroup(group: number, signal: NodeJS.Signals): Promise<void> {
  const deadline = Date.now() + STOP_TIMEOUT_MS;
  let isRunning = signalGroup(group, signal);
  while (isRunning && Date.now() < deadline) {
    await sleep(CHECK_INTERVAL_MS);
    isRunning = signalGroup(group, ONLY_CHECK);
  }
  if (isRunning) {
    printNote(`Some processes did not stop. To see them, run: pgrep -lg ${group}`);
  }
}

export { stopGroup };
