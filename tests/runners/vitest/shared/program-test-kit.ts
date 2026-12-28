import process from "node:process";
import { vi } from "vitest";
import type { Command } from "@/cli/drudgery/base/command.ts";
import { runProgram } from "@/cli/drudgery/base/run-program.ts";

interface Printed {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
}

function collect(stream: NodeJS.WriteStream): {
  readonly text: () => string;
  readonly stop: () => void;
} {
  let written = "";
  const spy = vi.spyOn(stream, "write").mockImplementation((chunk) => {
    written += String(chunk);
    return true;
  });
  return {
    text: () => written,
    stop: (): void => {
      spy.mockRestore();
    },
  };
}

/** Runs a program, and returns what it prints. */
async function printedBy(run: () => Promise<void>): Promise<Printed> {
  const stdout = collect(process.stdout);
  const stderr = collect(process.stderr);
  process.exitCode = 0;
  try {
    await run();
    return {
      status: process.exitCode,
      stdout: stdout.text(),
      stderr: stderr.text(),
    };
  } finally {
    process.exitCode = 0;
    stdout.stop();
    stderr.stop();
  }
}

/** Runs what a person types, and returns what the program prints. */
function runTyped(
  commands: readonly Command[],
  args: readonly string[],
): Promise<Printed> {
  return printedBy(() => runProgram("drudgery", commands, args));
}

export type { Printed };
export { printedBy, runTyped };
