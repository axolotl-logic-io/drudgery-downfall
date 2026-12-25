import { readFile, realpath } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import { setInterval } from "node:timers/promises";
import { PROCESS_INFO_BUDGET } from "#scripts/subprocess-budgets.ts";
import { createSubprocesses } from "#scripts/subprocesses.mts";

const NEXT_SERVER_TITLE = "next-server (v";
const SHUTDOWN_TIMEOUT_MS = 5000;
const EXIT_CHECK_INTERVAL_MS = 50;

interface DevelopmentServer {
  readonly pid: number;
  readonly appUrl: string;
}

// The server that the lock names. It may have stopped.
async function lockedServer(
  root: string,
): Promise<DevelopmentServer | undefined> {
  try {
    // Next writes its server's PID and address to the lock in the development
    // output directory.
    const lock: unknown = JSON.parse(
      await readFile(join(root, ".next/dev/lock"), "utf8"),
    );
    if (
      typeof lock === "object" &&
      lock !== null &&
      "pid" in lock &&
      "appUrl" in lock
    ) {
      const { pid, appUrl } = lock;
      if (
        typeof pid === "number" &&
        Number.isSafeInteger(pid) &&
        pid > 1 &&
        typeof appUrl === "string"
      ) {
        return { pid, appUrl };
      }
    }
  } catch (error) {
    if (
      !(
        error instanceof SyntaxError ||
        (error instanceof Error && "code" in error && error.code === "ENOENT")
      )
    ) {
      throw error;
    }
  }
  return undefined;
}

async function isCheckoutServer(pid: number, root: string): Promise<boolean> {
  const subprocess = createSubprocesses(PROCESS_INFO_BUDGET);
  const pidText = pid.toString(10);
  const title = await subprocess
    .run("ps", ["-p", pidText, "-o", "command="], { allowFailure: true })
    .catch(() => undefined);
  if (
    title?.status !== 0 ||
    !title.stdout.trimStart().startsWith(NEXT_SERVER_TITLE)
  ) {
    return false;
  }
  const cwd = await realpath(root);
  if (process.platform === "linux") {
    try {
      return (await realpath(`/proc/${pidText}/cwd`)) === cwd;
    } catch {
      return false;
    }
  }
  const result = await subprocess
    .run("lsof", ["-a", "-p", pidText, "-d", "cwd", "-Fn"], {
      allowFailure: true,
    })
    .catch(() => undefined);
  return result?.status === 0 && result.stdout.split("\n").includes(`n${cwd}`);
}

// This checkout's development server, if it is running. A stale lock can name a
// PID that now belongs to another process.
async function runningDevelopmentServer(
  root: string,
): Promise<DevelopmentServer | undefined> {
  const server = await lockedServer(root);
  if (server !== undefined && (await isCheckoutServer(server.pid, root))) {
    return server;
  }
  return undefined;
}

// Signal 0 only checks that the server is still there.
function signalServer(
  pid: number,
  signal: NodeJS.Signals | 0,
): "signalled" | "gone" {
  try {
    process.kill(pid, signal);
    return "signalled";
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ESRCH") {
      return "gone";
    }
    throw error;
  }
}

async function stopDevelopmentServer(root: string): Promise<void> {
  const server = await runningDevelopmentServer(root);
  if (server === undefined) {
    return;
  }
  const { pid } = server;
  if (signalServer(pid, "SIGTERM") === "gone") {
    return;
  }
  console.log("Stopping this checkout's development server before npm ci...");
  const deadline = Date.now() + SHUTDOWN_TIMEOUT_MS;
  for await (const _ of setInterval(EXIT_CHECK_INTERVAL_MS)) {
    if (signalServer(pid, 0) === "gone") {
      break;
    }
    if (Date.now() >= deadline) {
      throw new Error(
        "The development server is still shutting down. Run mise run setup again after it stops.",
      );
    }
  }
}

export { runningDevelopmentServer, stopDevelopmentServer };
