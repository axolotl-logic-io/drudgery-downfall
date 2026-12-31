import { CommandError } from "@/cli/base/command-error.ts";
import { CommandInputError } from "@/cli/base/command-input-error.ts";
import type { Environment } from "@/cli/drudgery-ops/shared/environments.ts";
import { withOpsDatabase } from "@/cli/drudgery-ops/shared/ops-database.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { accountIdOf } from "@/server/features/analytics/tracked-account-reads.ts";

interface AccountChoice {
  readonly environment: Environment;
  readonly email: string;
}

/**
 * Does work on the account with an address. Output never repeats the address,
 * because a terminal's log can be kept.
 */
async function onAccount<T>(
  { environment, email }: AccountChoice,
  operation: string,
  work: (account: UserId) => Promise<T>,
): Promise<T> {
  if (email.trim() === "") {
    throw new CommandInputError("EMAIL is empty.");
  }
  return await withOpsDatabase(environment, operation, async () => {
    const account = await accountIdOf(email);
    if (account === undefined) {
      throw new CommandError(`Nothing changed: no account in ${environment} has that address.`);
    }
    return await work(account);
  });
}

export type { AccountChoice };
export { onAccount };
