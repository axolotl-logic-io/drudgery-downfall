// Runs before npm ci, so it imports only Node built-ins.

import { spawnSync } from "node:child_process";
import process from "node:process";
import { inheritedEnvironment } from "#scripts/node-environment.ts";
import { ROOT } from "#scripts/repository-root.mts";

const COMMAND_TIMEOUT_MS = 180_000;

type StepOutcome = "succeeded" | "failed";

interface CommandOptions {
  readonly timeout?: number;
  readonly show?: boolean;
}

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

function reportUsage(usage: string): void {
  console.error(`Usage: ${usage}`);
  process.exitCode = 2;
}

export type { StepOutcome };
export { prerequisites, reportFailure, reportUsage, runCommand };
