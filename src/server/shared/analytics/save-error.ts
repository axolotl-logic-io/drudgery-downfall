import {
  type CountedReport,
  type ErrorReport,
  insertErrors,
} from "@/server/shared/analytics/error-writes.ts";
import { trackingWrite } from "@/server/shared/analytics/tracking-write.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";

const WAITING_MAX = 50;

const waiting = new Map<string, CountedReport>();
let lastSave: Promise<void> = Promise.resolve();
let nextSave: Promise<void> | undefined;

function fingerprintOf({
  source,
  operation,
  route,
  facts: { name, code, message },
}: ErrorReport): string {
  return hexSha256(
    JSON.stringify([source, name, operation, code, message, route]),
  );
}

function wait(report: ErrorReport): void {
  const fingerprint = fingerprintOf(report);
  const key = `${fingerprint}|${report.account ?? ""}`;
  const same = waiting.get(key);
  if (same !== undefined) {
    waiting.set(key, { ...same, count: same.count + 1 });
  } else if (waiting.size < WAITING_MAX) {
    waiting.set(key, { fingerprint, report, count: 1 });
  }
}

async function saveWaiting(): Promise<void> {
  nextSave = undefined;
  const reports = [...waiting.values()].toSorted((left, right) =>
    left.fingerprint < right.fingerprint ? -1 : 1,
  );
  waiting.clear();
  await trackingWrite("saveError", (tx) => insertErrors(tx, reports));
}

// One save runs at a time. Errors that arrive during it wait for the next one,
// where repeats only raise a count. So a flood takes one connection, and at
// most WAITING_MAX rows a save. trackingWrite only prints its own failures, so
// a failed save can't lead to another one.
function saveError(report: ErrorReport): Promise<void> {
  wait(report);
  if (nextSave === undefined) {
    nextSave = lastSave.then(saveWaiting);
    lastSave = nextSave;
  }
  return nextSave;
}

export { saveError };
