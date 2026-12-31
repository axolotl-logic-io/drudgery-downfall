import { readFile, realpath } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import { ROOT } from "@/cli/base/repository-root.mts";
import { developmentPortSetting } from "@/cli/shared/node-environment.mts";
import { createSubprocesses } from "@/cli/shared/subprocesses.ts";
import { hasCode } from "@/shared/has-code.ts";

const NEXT_DEFAULT_PORT = "3000";
const NEXT_SERVER_TITLE = "next-server (v";
const PROCESS_INFO_BUDGET = { name: "development server identity", timeout: 10_000 };

interface DevelopmentServer {
  readonly pid: number;
  readonly appUrl: string;
}

async function lockedServer(root: string): Promise<DevelopmentServer | undefined> {
  try {
    const lock: unknown = JSON.parse(await readFile(join(root, ".next/dev/lock"), "utf8"));
    if (typeof lock === "object" && lock !== null && "pid" in lock && "appUrl" in lock) {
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
    if (!(error instanceof SyntaxError || hasCode(error, "ENOENT"))) {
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
  if (title?.status !== 0 || !title.stdout.trimStart().startsWith(NEXT_SERVER_TITLE)) {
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

async function runningDevelopmentServer(root: string): Promise<DevelopmentServer | undefined> {
  const server = await lockedServer(root);
  if (server !== undefined && (await isCheckoutServer(server.pid, root))) {
    return server;
  }
  return undefined;
}

/** The address of this checkout's development server, running or not. */
async function devOrigin(root: string = ROOT): Promise<string> {
  const server = await runningDevelopmentServer(root);
  if (server !== undefined) {
    return new URL(server.appUrl).origin;
  }
  return `http://localhost:${developmentPortSetting() ?? NEXT_DEFAULT_PORT}`;
}

export { devOrigin };
