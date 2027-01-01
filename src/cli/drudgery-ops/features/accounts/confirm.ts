import { once } from "node:events";
import process from "node:process";
import { createInterface } from "node:readline/promises";

/** Asks a question. Closing the input, such as with Ctrl+D, counts as no. */
async function isConfirmed(question: string): Promise<boolean> {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  try {
    const answer = await Promise.race([
      terminal.question(`${question} Type "yes" to go on: `),
      once(terminal, "close").then((): string => ""),
    ]);
    return answer.trim().toLowerCase() === "yes";
  } finally {
    terminal.close();
  }
}

export { isConfirmed };
