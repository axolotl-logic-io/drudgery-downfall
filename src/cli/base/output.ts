import process from "node:process";
import { cleanLines } from "./clean-text.ts";

/** Prints an answer, which a script can read or save. */
function printAnswer(text: string): void {
  process.stdout.write(`${text}\n`);
}

/** Tells the person something without mixing it into the answer. */
function printNote(text: string): void {
  process.stderr.write(`${cleanLines(text)}\n`);
}

export { printAnswer, printNote };
