import type { Command } from "@/cli/drudgery/base/command.ts";
import { runProgram } from "@/cli/drudgery/base/run-program.ts";
import { ACCOUNT_COMMANDS } from "@/cli/drudgery/features/accounts/commands.ts";
import { ANALYTICS_COMMANDS } from "@/cli/drudgery/features/analytics/commands.ts";
import { FEEDBACK_COMMANDS } from "@/cli/drudgery/features/feedback/commands.ts";

// A new feature adds its commands here.
const COMMANDS: readonly Command[] = [
  ...ACCOUNT_COMMANDS,
  ...ANALYTICS_COMMANDS,
  ...FEEDBACK_COMMANDS,
];

function runDrudgery(args: readonly string[]): Promise<void> {
  return runProgram("drudgery", COMMANDS, args);
}

export { runDrudgery };
