import process from "node:process";
import type { UserId } from "@/domain/shared/ids.ts";
import { firstKeptDay } from "@/server/features/analytics/counted-rows.ts";
import { setTestAccount } from "@/server/features/analytics/test-account-writes.ts";
import { utcDate } from "@/shared/utc-date.ts";
import { runFlagCommand } from "./account-command.ts";

const now = new Date();

await runFlagCommand(process.argv.slice(2), {
  task: "ops:test-account",
  set: (account: UserId, isOn: boolean): ReturnType<typeof setTestAccount> =>
    setTestAccount(account, isOn, now),
  describe: (isOn: boolean): string =>
    isOn ? "is a test account" : "counts like any other",
  note: (isOn: boolean): string => {
    const day = utcDate(firstKeptDay(now));
    return `Totals of days, weeks and months that began on or after ${day} (UTC) now match. Earlier totals stay as they were, because some of their rows may be deleted.${isOn ? "" : " Rows that were deleted while this was a test account can't be counted again."}`;
  },
});
