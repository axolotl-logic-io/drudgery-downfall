import process from "node:process";
import { CommandError } from "./command-error.ts";
import { CommandInputError } from "./command-input-error.ts";
import { printNote } from "./output.ts";

const FAILED = 1;
const TYPED_WRONG = 2;

/** Runs a program, and tells the person why it stopped. Faults pass through. */
async function explainFailure(
  program: string,
  run: () => Promise<void>,
): Promise<void> {
  try {
    await run();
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

export { explainFailure };
