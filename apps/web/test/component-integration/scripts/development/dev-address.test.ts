// The development site's address: the running `next dev`'s, from the lock
// it writes, or else the one `next dev` would take.
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { devOrigin } from "../../../../scripts/development/dev-address.ts";
import {
  ensureScratchDirectory,
  scratchDirectory,
} from "../../../support/scratch-directory.mts";

let web: string;

function writeLock(pid: number, appUrl: string): void {
  const folder = join(web, ".next/dev");
  ensureScratchDirectory(folder);
  writeFileSync(
    join(folder, "lock"),
    JSON.stringify({ pid, port: 0, hostname: "localhost", appUrl }),
  );
}

// Above the largest pid Linux (4194304) or macOS (99998) gives, so no
// process has it.
const NO_PROCESS = 4_194_305;

describe("devOrigin", () => {
  beforeEach(() => {
    web = scratchDirectory("dev-address");
    vi.stubEnv("PORT", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(web, { recursive: true, force: true });
  });

  test("is the running server's address, whatever port it was given", () => {
    writeLock(process.pid, "http://localhost:4123");

    expect(devOrigin(web)).toBe("http://localhost:4123");
  });

  test("ignores a lock left by a server that has stopped", () => {
    writeLock(NO_PROCESS, "http://localhost:4123");

    expect(devOrigin(web)).toBe("http://localhost:3000");
  });

  test("ignores a lock it can't read", () => {
    ensureScratchDirectory(join(web, ".next/dev"));
    writeFileSync(join(web, ".next/dev/lock"), "not json");

    expect(devOrigin(web)).toBe("http://localhost:3000");
  });

  test("takes PORT when no server is running", () => {
    vi.stubEnv("PORT", "4567");

    expect(devOrigin(web)).toBe("http://localhost:4567");
  });
});
