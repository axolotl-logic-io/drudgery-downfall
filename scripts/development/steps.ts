// The checks and steps of `mise run setup`. Node
// built-ins only: setup runs them before npm ci.

import { spawnSync } from "node:child_process";
import process from "node:process";
import { inheritedEnvironment } from "#scripts/node-environment.ts";
import { ROOT } from "#scripts/repository-root.mts";

const COMMAND_TIMEOUT_MS = 180_000;

type StepOutcome = "succeeded" | "failed";

interface CommandOptions {
  readonly timeout?: number;
  // Shows the command's output, for one that prints no credentials.
  readonly show?: boolean;
}

// Runs the command to its end, and says so if it was stopped at its time limit.
// Its output is hidden unless shown, since a tool's output may hold connection
// credentials.
function runCommand(
  program: string,
  args: readonly string[],
  { timeout = COMMAND_TIMEOUT_MS, show = false }: CommandOptions = {},
): StepOutcome {
  let stdio: "pipe" | ["ignore", "inherit", "inherit"] = "pipe";
  if (show === true) {
    stdio = ["ignore", "inherit", "inherit"];
  }
  const result = spawnSync(program, args, {
    cwd: ROOT,
    env: inheritedEnvironment(),
    encoding: "utf8",
    timeout,
    stdio,
  });
  if (result.status === 0) {
    return "succeeded";
  }
  if (
    result.error !== undefined &&
    "code" in result.error &&
    result.error.code === "ETIMEDOUT"
  ) {
    console.error(
      `${program} ${args.join(" ")} was stopped at its time limit.`,
    );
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
    [runCommand("npm", ["--version"]), "npm: run mise install."],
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
export { prerequisites, reportFailure, reportUsage, runCommand };
