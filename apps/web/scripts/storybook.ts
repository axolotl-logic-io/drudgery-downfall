// `mise run //apps/web:storybook`: starts Storybook on a port derived from this
// checkout so it can run beside the Next.js development server. Any arguments
// go to `storybook dev`.

import { spawn } from "node:child_process";
import process from "node:process";
import { inheritedEnvironment } from "../../../scripts/node-environment.ts";
import { developmentPort } from "./db/database-names.ts";

const STORYBOOK_PORT_OFFSET = 10_000;

function storybookPort(): string {
  return (developmentPort() + STORYBOOK_PORT_OFFSET).toString(10);
}

// Pass --exact-port so Storybook fails on a collision rather than switching
// ports silently behind the caller.
const lifetime = new AbortController();
const server = spawn(
  "storybook",
  ["dev", "--port", storybookPort(), "--exact-port", ...process.argv.slice(2)],
  {
    stdio: "inherit",
    signal: lifetime.signal,
    env: inheritedEnvironment(),
  },
);

function interrupt(): void {
  server.kill("SIGINT");
}

function terminate(): void {
  lifetime.abort();
}

process.once("SIGINT", interrupt);
process.once("SIGTERM", terminate);
server.once("error", (error): void => {
  if (!lifetime.signal.aborted) {
    process.stderr.write(`Could not start Storybook: ${error.message}\n`);
  }
});
server.once("close", (code): void => {
  process.off("SIGINT", interrupt);
  process.off("SIGTERM", terminate);
  process.exitCode = code ?? 1;
});
