import type { CommandAnswer } from "@/cli/base/command.ts";
import { type AccountChoice, onAccount } from "@/cli/drudgery-ops/features/accounts/on-account.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { setAdmin } from "@/server/features/analytics/admin-writes.ts";
import { firstKeptDay } from "@/server/features/analytics/counted-rows.ts";
import { setTestAccount } from "@/server/features/analytics/test-account-writes.ts";
import { setPrioritize } from "@/server/features/priorities/prioritize-flag-writes.ts";
import { utcDate } from "@/shared/utc-date.ts";

interface AccountFlag {
  readonly operation: string;
  readonly set: (account: UserId, isOn: boolean, now: Date) => Promise<"changed" | "unchanged">;
  readonly on: string;
  readonly off: string;
  readonly note?: (isOn: boolean, now: Date) => string;
}

function totalsNote(isOn: boolean, now: Date): string {
  const day = utcDate(firstKeptDay(now));
  return `Totals of days, weeks and months that began on or after ${day} (UTC) now match. Earlier totals stay as they were, because some of their rows may be deleted.${isOn ? "" : " Rows that were deleted while this was a test account can't be counted again."}`;
}

const ADMIN_FLAG: AccountFlag = {
  operation: "accounts admin",
  set: setAdmin,
  on: "can read and export everyone's analytics records",
  off: "can read and export only its own analytics records",
};

const TEST_FLAG: AccountFlag = {
  operation: "accounts test",
  set: setTestAccount,
  on: "is a test account",
  off: "counts like any other",
  note: totalsNote,
};

const PRIORITIZE_FLAG: AccountFlag = {
  operation: "accounts prioritize",
  set: setPrioritize,
  on: "has Prioritize on",
  off: "has Prioritize off",
};

/** Turns one of an account's flags on or off. */
async function setFlag(
  flag: AccountFlag,
  choice: AccountChoice,
  isOn: boolean,
): Promise<CommandAnswer> {
  const now = new Date();
  const result = await onAccount(choice, flag.operation, (account) => flag.set(account, isOn, now));
  const data = { environment: choice.environment, result, on: isOn };
  const state = isOn ? flag.on : flag.off;
  if (result === "unchanged") {
    return { text: `Nothing changed: the account already ${state}.`, data };
  }
  const note = flag.note === undefined ? "" : `\n${flag.note(isOn, now)}`;
  return { text: `Saved: the account now ${state}.${note}`, data };
}

export { type AccountFlag, ADMIN_FLAG, PRIORITIZE_FLAG, setFlag, TEST_FLAG };
