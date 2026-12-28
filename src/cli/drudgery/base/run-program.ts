import { CommandInputError } from "@/cli/base/command-input-error.ts";
import {
  parseTyped,
  programParser,
  withHelp,
} from "@/cli/base/command-line.ts";
import { explainFailure } from "@/cli/base/explain-failure.ts";
import { type Command, NO_COMMAND, withCommands } from "./command.ts";

/** Runs what was typed. Answers go to stdout, and everything else to stderr. */
async function runProgram(
  program: string,
  commands: readonly Command[],
  args: readonly string[],
): Promise<void> {
  await explainFailure(program, async () => {
    const parser = programParser(program).option("json", {
      type: "boolean",
      describe: "Print the answer as JSON, for scripts",
    });
    const typed = await parseTyped(
      withHelp(withCommands(parser, commands)),
      args,
    );
    if (typed?._.length === 0) {
      // yargs counts a command after "--", but doesn't run it.
      throw new CommandInputError(NO_COMMAND);
    }
  });
}

export { runProgram };
