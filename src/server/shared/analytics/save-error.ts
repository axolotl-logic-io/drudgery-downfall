import {
  type CountedReport,
  type ErrorReport,
  insertErrors,
} from "@/server/shared/analytics/error-writes.ts";
import { errorWrite } from "@/server/shared/analytics/tracking-write.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { printFailure } from "@/server/shared/errors/print-failure.ts";

// Anyone can post browser errors, so they can't take the server's places.
const WAITING_MAX = 50;

type Waiting = Map<string, CountedReport>;

const waiting: Readonly<Record<ErrorReport["source"], Waiting>> = {
  browser: new Map(),
  server: new Map(),
};
let lastSave: Promise<void> = Promise.resolve();
let nextSave: Promise<void> | undefined;
let dropped = 0;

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
  const sameSource = waiting[report.source];
  const same = sameSource.get(key);
  if (same !== undefined) {
    sameSource.set(key, { ...same, count: same.count + 1 });
  } else if (sameSource.size < WAITING_MAX) {
    sameSource.set(key, { fingerprint, report, count: 1 });
  } else {
    dropped += 1;
  }
}

function printDropped(): void {
  if (dropped > 0) {
    printFailure(
      "tracking-error",
      "dropped",
      "saveError",
      new Error(`Too many errors were waiting, so ${dropped} were dropped`),
    );
    dropped = 0;
  }
}

async function saveWaiting(): Promise<void> {
  nextSave = undefined;
  printDropped();
  const reports = [
    ...waiting.browser.values(),
    ...waiting.server.values(),
  ].toSorted((left, right) => (left.fingerprint < right.fingerprint ? -1 : 1));
  waiting.browser.clear();
  waiting.server.clear();
  await errorWrite("saveError", (tx) => insertErrors(tx, reports));
}

// One save runs at a time. Errors that arrive during it wait for the next one,
// where repeats only raise a count. So a flood takes one connection, and at
// most WAITING_MAX rows of each source a save. errorWrite only prints its own
// failures, so a failed save can't lead to another one.
function saveError(report: ErrorReport): Promise<void> {
  wait(report);
  if (nextSave === undefined) {
    nextSave = lastSave.then(saveWaiting);
    lastSave = nextSave;
  }
  return nextSave;
}

export { saveError };
