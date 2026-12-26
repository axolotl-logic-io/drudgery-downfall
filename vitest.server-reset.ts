import type { TestProject } from "vitest/node";
import { holdDatabase } from "#scripts/db/database-lock.ts";
import { localDatabase } from "#scripts/db/database-names.mts";
import { resetDatabase } from "#scripts/db/local-databases.ts";
import { startTestClock } from "#tests/runners/vitest/server/shared/server-clock-test-kit.ts";

export default async function setup(
  project: TestProject,
): Promise<() => Promise<void>> {
  const database = localDatabase("server");
  const hold = await holdDatabase(database);
  try {
    await resetDatabase(database);
    project.provide("testClockOffset", await startTestClock(database.url));
  } catch (error) {
    await hold.release();
    throw error;
  }
  return hold.release;
}
