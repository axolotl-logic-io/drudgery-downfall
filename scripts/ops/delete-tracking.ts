import process from "node:process";
import { reportUsage } from "#scripts/development/steps.ts";
import { tableText } from "#src/cli/drudgery/base/table.ts";
import type { UserId } from "#src/domain/shared/ids.ts";
import {
  countTrackedRows,
  deleteTrackedRows,
  type TrackedRowCounts,
} from "#src/server/features/analytics/tracked-rows-writes.ts";
import { onAccount } from "./account-command.ts";
import { isConfirmed } from "./confirm.ts";
import { isOpsEnvironment } from "./environment.ts";

function printCounts(counts: TrackedRowCounts): void {
  console.log(
    tableText(
      ["Table", "Rows"],
      [
        ["action_events", counts.actions],
        ["page_views", counts.pageViews],
        ["page_speeds", counts.pageSpeeds],
        ["error_events", counts.errors],
      ],
    ),
  );
}

function hasRows(counts: TrackedRowCounts): boolean {
  return Object.values(counts).some((count) => count !== 0);
}

async function deleteTracking(
  account: UserId,
  environment: string,
): Promise<void> {
  const found = await countTrackedRows(account);
  printCounts(found);
  if (!hasRows(found)) {
    console.log("There is nothing to delete.");
    return;
  }
  if (
    !(await isConfirmed(
      `Delete these rows from ${environment}? The account and the totals stay.`,
    ))
  ) {
    console.log("Nothing was deleted.");
    return;
  }
  const deletedAt = await deleteTrackedRows(account);
  const left = await countTrackedRows(account, deletedAt);
  if (hasRows(left)) {
    console.error(
      "Some rows were saved while this ran, and are left. Run this again:",
    );
    printCounts(left);
    process.exitCode = 1;
    return;
  }
  console.log("Deleted. None of these rows are left.");
}

async function run(args: readonly string[]): Promise<void> {
  const [environment, email = "", ...extra] = args;
  if (!isOpsEnvironment(environment) || email === "" || extra.length > 0) {
    reportUsage(
      "mise run ops:delete-tracking production|preview|development EMAIL",
    );
    return;
  }
  await onAccount(environment, email, "ops:delete-tracking", deleteTracking);
}

await run(process.argv.slice(2));
