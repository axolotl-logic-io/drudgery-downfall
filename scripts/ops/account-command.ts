import process from "node:process";
import { reportUsage } from "#scripts/development/steps.ts";
import type { UserId } from "#src/domain/shared/ids.ts";
import { accountIdOf } from "#src/server/features/analytics/tracked-account-reads.ts";
import { isOpsEnvironment, withOpsDatabase } from "./environment.ts";

type AccountWork = (account: UserId, environment: string) => Promise<void>;

// Output never repeats the address, because a terminal's log can be kept.
async function onAccount(
  environment: string,
  email: string,
  operation: string,
  work: AccountWork,
): Promise<void> {
  await withOpsDatabase(environment, operation, async () => {
    const account = await accountIdOf(email);
    if (account === undefined) {
      console.error(
        `Nothing changed: no account in ${environment} has that address.`,
      );
      process.exitCode = 1;
      return;
    }
    await work(account, environment);
  });
}

interface FlagCommand {
  readonly task: string;
  readonly set: (
    account: UserId,
    isOn: boolean,
  ) => Promise<"changed" | "unchanged">;
  readonly describe: (isOn: boolean) => string;
  readonly note?: (isOn: boolean) => string;
}

async function runFlagCommand(
  args: readonly string[],
  { task, set, describe, note }: FlagCommand,
): Promise<void> {
  const [environment, email = "", flag, ...extra] = args;
  if (
    !isOpsEnvironment(environment) ||
    email === "" ||
    !(flag === undefined || flag === "--off") ||
    extra.length > 0
  ) {
    reportUsage(
      `mise run ${task} production|preview|development EMAIL [--off]`,
    );
    return;
  }
  const isOn = flag === undefined;
  await onAccount(environment, email, task, async (account) => {
    const result = await set(account, isOn);
    if (result === "unchanged") {
      console.log(`Nothing changed: the account already ${describe(isOn)}.`);
      return;
    }
    console.log(`Saved: the account now ${describe(isOn)}.`);
    if (note !== undefined) {
      console.log(note(isOn));
    }
  });
}

export { onAccount, runFlagCommand };
