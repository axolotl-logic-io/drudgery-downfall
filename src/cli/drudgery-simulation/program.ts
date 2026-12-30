import type { Command } from "@/cli/base/command.ts";
import { runProgram } from "@/cli/base/run-program.ts";
import { PRIORITY_COMMANDS } from "@/cli/drudgery-simulation/features/priorities/commands.ts";

// A new feature adds its commands here.
const COMMANDS: readonly Command[] = [...PRIORITY_COMMANDS];

function runSimulation(args: readonly string[]): Promise<void> {
  return runProgram("drudgery-simulation", COMMANDS, args);
}

export { runSimulation };
