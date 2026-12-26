import process from "node:process";
import { vi } from "vitest";
import type { Command } from "@/cli/base/command.ts";
import { runProgram } from "@/cli/base/run-program.ts";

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

/** Runs what a person types, and returns what the program prints. */
async function runTyped(
  commands: readonly Command[],
  args: readonly string[],
): Promise<Printed> {
  const stdout = collect(process.stdout);
  const stderr = collect(process.stderr);
  process.exitCode = 0;
  try {
    await runProgram("drudgery", commands, args);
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

export type { Printed };
export { runTyped };
