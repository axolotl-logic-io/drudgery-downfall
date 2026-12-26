import process from "node:process";
import type { Command } from "#src/cli/base/command.ts";
import { runProgram } from "#src/cli/base/run-program.ts";
import { ACCOUNT_COMMANDS } from "#src/cli/features/accounts/commands.ts";
import { ANALYTICS_COMMANDS } from "#src/cli/features/analytics/commands.ts";
import { FEEDBACK_COMMANDS } from "#src/cli/features/feedback/commands.ts";

// A new feature adds its commands here.
const COMMANDS: readonly Command[] = [
  ...ACCOUNT_COMMANDS,
  ...ANALYTICS_COMMANDS,
  ...FEEDBACK_COMMANDS,
];

await runProgram("drudgery", COMMANDS, process.argv.slice(2));
