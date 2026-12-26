import process from "node:process";
import { cleanJson, cleanLines } from "./clean-text.ts";
import { type Command, CommandError } from "./command.ts";
import { commandHelp, programHelp } from "./command-help.ts";
import { CommandInputError } from "./command-input-error.ts";
import { readCommandLine } from "./command-line.ts";
import { printAnswer, printNote } from "./output.ts";

const FAILED = 1;
const TYPED_WRONG = 2;

async function answerTo(
  program: string,
  commands: readonly Command[],
  args: readonly string[],
): Promise<string> {
  const line = readCommandLine(commands, args);
  if (line.kind === "help") {
    return line.command === undefined
      ? programHelp(program, commands)
      : commandHelp(program, line.command);
  }
  const { text, data } = await line.command.run(line.input);
  return line.isJson ? cleanJson(data) : cleanLines(text);
}

/** Runs what was typed. Answers go to stdout, and everything else to stderr. */
async function runProgram(
  program: string,
  commands: readonly Command[],
  args: readonly string[],
): Promise<void> {
  try {
    printAnswer(await answerTo(program, commands, args));
  } catch (error) {
    if (error instanceof CommandInputError) {
      printNote(`${error.message}\nTo see what you can run: ${program} help`);
      process.exitCode = TYPED_WRONG;
    } else if (error instanceof CommandError) {
      printNote(error.message);
      process.exitCode = FAILED;
    } else {
      throw error;
    }
  }
}

export { runProgram };
