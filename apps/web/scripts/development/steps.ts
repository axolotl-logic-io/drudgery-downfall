// The checks and steps of `mise run setup`. Node
// built-ins only: setup runs them before npm ci.

import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { inheritedEnvironment } from "../../../../scripts/node-environment.ts";

const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const ROOT = resolve(WEB_ROOT, "../..");
const COMMAND_TIMEOUT_MS = 180_000;

type StepOutcome = "succeeded" | "failed";

interface CommandOptions {
  readonly cwd?: string;
  readonly timeout?: number;
  // Shows the command's output, for one that prints only its own messages.
  readonly show?: boolean;
}

// Runs the command to its end. Its output is hidden unless shown, since a
// tool's output may hold connection credentials.
function runCommand(
  program: string,
  args: readonly string[],
  {
    cwd = WEB_ROOT,
    timeout = COMMAND_TIMEOUT_MS,
    show = false,
  }: CommandOptions = {},
): StepOutcome {
  let stdio: "pipe" | ["ignore", "inherit", "inherit"] = "pipe";
  if (show === true) {
    stdio = ["ignore", "inherit", "inherit"];
  }
  const result = spawnSync(program, args, {
    cwd,
    env: inheritedEnvironment(),
    encoding: "utf8",
    timeout,
    stdio,
  });
  if (result.status === 0) {
    return "succeeded";
  }
  return "failed";
}

function checkNodeVersion(): StepOutcome {
  if (process.versions.node.startsWith("24.")) {
    return "succeeded";
  }
  return "failed";
}

// The tools every task needs, each with what to do when it's missing.
function prerequisites(): [StepOutcome, string][] {
  return [
    [checkNodeVersion(), "Node 24: run mise install."],
    [runCommand("npm", ["--version"], { cwd: ROOT }), "npm: run mise install."],
    [
      runCommand("docker", ["info"]),
      "Docker engine: install Docker and start its engine.",
    ],
    [
      runCommand("docker", ["compose", "version"]),
      "Docker Compose: install the Compose plugin.",
    ],
  ];
}

// Prints the failure and sets the exit code; prints no error details, which
// may hold credentials.
function reportFailure(error: unknown): void {
  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(
      "The command failed unexpectedly; no credentials were printed.",
    );
  }
  process.exitCode = 1;
}

// Prints how to run the command, for arguments it doesn't take.
function reportUsage(usage: string): void {
  console.error(`Usage: ${usage}`);
  process.exitCode = 2;
}

export type { StepOutcome };
export {
  prerequisites,
  ROOT,
  reportFailure,
  reportUsage,
  runCommand,
  WEB_ROOT,
};
