import { type StdioOptions, spawnSync } from "node:child_process";
import { join } from "node:path";
import { printNote } from "@/cli/base/output.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { inheritedEnvironment } from "@/cli/shared/node-environment.mts";
import { hasCode } from "@/shared/has-code.ts";

const TOOL_TIMEOUT_MS = 180_000;
// A tool's output goes to stderr, so that stdout holds only the answer.
const STDERR = 2;
const OUTPUT: Readonly<Record<ToolOutput, StdioOptions>> = {
  hidden: "ignore",
  // For a tool whose answer nobody needs.
  errors: ["ignore", "ignore", STDERR],
  shown: ["ignore", STDERR, STDERR],
  // The tool can ask questions.
  interactive: ["inherit", STDERR, STDERR],
};

type ToolOutput = "hidden" | "errors" | "shown" | "interactive";

interface ToolOptions {
  /** The folder to run in. Without one, this checkout. */
  readonly cwd?: string;
  readonly output?: ToolOutput;
  /** Zero means no limit. */
  readonly timeout?: number;
}

/** The path of a program that an npm package installs. */
function packageProgram(name: string): string {
  return join(ROOT, "node_modules/.bin", name);
}

/** Runs another program. */
function runTool(
  program: string,
  args: readonly string[],
  { cwd = ROOT, output = "shown", timeout = TOOL_TIMEOUT_MS }: ToolOptions = {},
): "succeeded" | "failed" {
  const { status, error } = spawnSync(program, args, {
    cwd,
    env: inheritedEnvironment(),
    timeout,
    stdio: OUTPUT[output],
  });
  if (status === 0) {
    return "succeeded";
  }
  if (hasCode(error, "ETIMEDOUT")) {
    printNote(`${program} ${args.join(" ")} was stopped at its time limit.`);
  }
  return "failed";
}

export { packageProgram, runTool };
