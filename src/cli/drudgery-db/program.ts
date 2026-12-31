import type { Command } from "@/cli/base/command.ts";
import { runProgram } from "@/cli/base/run-program.ts";
import { DATABASE_COMMANDS } from "@/cli/drudgery-db/features/databases/commands.ts";
import { SCHEMA_COMMANDS } from "@/cli/drudgery-db/features/schema/commands.ts";
import { SETUP_COMMANDS } from "@/cli/drudgery-db/features/setup/commands.ts";
import { SIGN_IN_COMMANDS } from "@/cli/drudgery-db/features/sign-in/commands.ts";

// A new feature adds its commands here.
const COMMANDS: readonly Command[] = [
  ...SETUP_COMMANDS,
  ...DATABASE_COMMANDS,
  ...SCHEMA_COMMANDS,
  ...SIGN_IN_COMMANDS,
];

function runDatabaseProgram(args: readonly string[]): Promise<void> {
  return runProgram("drudgery-db", COMMANDS, args);
}

export { runDatabaseProgram };
