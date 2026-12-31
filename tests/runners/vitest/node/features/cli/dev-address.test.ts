import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { expect, onTestFinished, test, vi } from "vitest";
import { ensureScratchDirectory, scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { devOrigin } from "@/cli/drudgery-db/features/sign-in/dev-address.ts";

test("the development address ignores a lock whose process ID now belongs to another program", async () => {
  const checkout = scratchDirectory("dev-address");
  onTestFinished(() => {
    vi.unstubAllEnvs();
    rmSync(checkout, { recursive: true, force: true });
  });
  ensureScratchDirectory(join(checkout, ".next/dev"));
  writeFileSync(
    join(checkout, ".next/dev/lock"),
    JSON.stringify({ pid: process.pid, appUrl: "http://localhost:4321" }),
  );
  vi.stubEnv("PORT", "4000");

  expect(await devOrigin(checkout)).toBe("http://localhost:4000");
});
