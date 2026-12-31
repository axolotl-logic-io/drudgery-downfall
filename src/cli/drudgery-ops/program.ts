import type { Command } from "@/cli/base/command.ts";
import { runProgram } from "@/cli/base/run-program.ts";
import { ACCOUNT_COMMANDS } from "@/cli/drudgery-ops/features/accounts/commands.ts";
import { ENV_COMMANDS } from "@/cli/drudgery-ops/features/env/commands.ts";
import { RELEASE_COMMANDS } from "@/cli/drudgery-ops/features/release/commands.ts";
import { ZOTERO_COMMANDS } from "@/cli/drudgery-ops/features/zotero/commands.ts";

// A new feature adds its commands here.
const COMMANDS: readonly Command[] = [
  ...ENV_COMMANDS,
  ...ACCOUNT_COMMANDS,
  ...RELEASE_COMMANDS,
  ...ZOTERO_COMMANDS,
];

function runOps(args: readonly string[]): Promise<void> {
  return runProgram("drudgery-ops", COMMANDS, args);
}

export { runOps };
