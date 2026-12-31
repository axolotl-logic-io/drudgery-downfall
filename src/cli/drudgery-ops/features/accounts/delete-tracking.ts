import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { printNote } from "@/cli/base/output.ts";
import { tableText } from "@/cli/base/table.ts";
import { isConfirmed } from "@/cli/drudgery-ops/features/accounts/confirm.ts";
import { type AccountChoice, onAccount } from "@/cli/drudgery-ops/features/accounts/on-account.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  countTrackedRows,
  deleteTrackedRows,
  type TrackedRowCounts,
} from "@/server/features/analytics/tracked-rows-writes.ts";

function countsText(counts: TrackedRowCounts): string {
  return tableText(
    ["Table", "Rows"],
    [
      ["action_events", counts.actions],
      ["page_views", counts.pageViews],
      ["page_speeds", counts.pageSpeeds],
      ["error_events", counts.errors],
    ],
  );
}

function hasRows(counts: TrackedRowCounts): boolean {
  return Object.values(counts).some((count) => count !== 0);
}

async function deleteRows(account: UserId, environment: string): Promise<CommandAnswer> {
  const found = await countTrackedRows(account);
  printNote(countsText(found));
  if (!hasRows(found)) {
    return { text: "There is nothing to delete.", data: { environment, deleted: false, found } };
  }
  if (
    !(await isConfirmed(`Delete these rows from ${environment}? The account and the totals stay.`))
  ) {
    return { text: "Nothing was deleted.", data: { environment, deleted: false, found } };
  }
  const deletedAt = await deleteTrackedRows(account);
  const left = await countTrackedRows(account, deletedAt);
  if (hasRows(left)) {
    throw new CommandError(
      `Some rows were saved while this ran, and are left. Run this again:\n${countsText(left)}`,
    );
  }
  return {
    text: "Deleted. None of these rows are left.",
    data: { environment, deleted: true, found },
  };
}

/** Counts an account's analytics and error rows, asks, and then deletes them. */
function deleteTracking(choice: AccountChoice): Promise<CommandAnswer> {
  return onAccount(choice, "accounts delete-tracking", (account) =>
    deleteRows(account, choice.environment),
  );
}

export { deleteTracking };
