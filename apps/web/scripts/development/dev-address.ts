// The development site's address. A running `next dev` records its address
// in .next/dev/lock, whatever port it was given, so the sign-in link points
// at the server that is actually running. Without one, the address is the
// one `next dev` would take: PORT, or Next's default.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { developmentPortSetting } from "../../../../scripts/node-environment.ts";
import { WEB_ROOT } from "./steps.ts";

const NEXT_DEFAULT_PORT = "3000";

interface DevServerInfo {
  readonly pid: number;
  readonly appUrl: string;
}

function isDevServerInfo(value: unknown): value is DevServerInfo {
  return (
    typeof value === "object" &&
    value !== null &&
    "pid" in value &&
    typeof value.pid === "number" &&
    "appUrl" in value &&
    typeof value.appUrl === "string"
  );
}

// Signal 0 tests for the process without touching it. EPERM means it runs
// as another user, but it runs.
function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "EPERM";
  }
}

// The address the running development server recorded, if one is running.
// A lock left by a server that has stopped is ignored.
function runningDevOrigin(webRoot: string): string | undefined {
  let info: unknown;
  try {
    info = JSON.parse(readFileSync(join(webRoot, ".next/dev/lock"), "utf8"));
  } catch {
    return undefined;
  }
  if (isDevServerInfo(info) && isRunning(info.pid)) {
    return new URL(info.appUrl).origin;
  }
  return undefined;
}

function devOrigin(webRoot: string = WEB_ROOT): string {
  return (
    runningDevOrigin(webRoot) ??
    `http://localhost:${developmentPortSetting() ?? NEXT_DEFAULT_PORT}`
  );
}

export { devOrigin };
