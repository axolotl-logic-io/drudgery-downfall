import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import {
  smokeChecks,
  withProtectionBypass,
} from "@/cli/drudgery-ops/features/release/smoke-checks.ts";
import { readVercelBypassSecretIfSet } from "@/server/shared/env.ts";

/** Checks that a deployed site answers. */
async function smoke(url: string, hasDatabase: boolean): Promise<CommandAnswer> {
  const failures = await smokeChecks(
    url,
    withProtectionBypass(fetch, readVercelBypassSecretIfSet()),
    hasDatabase,
  );
  if (failures.length > 0) {
    throw new CommandError(failures.map((failure) => `Smoke check failed: ${failure}`).join("\n"));
  }
  return { text: `Every smoke check passed against ${url}.`, data: { url, passed: true } };
}

export { smoke };
