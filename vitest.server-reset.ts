import type { TestProject } from "vitest/node";
import { startTestClock } from "#tests/runners/vitest/server/shared/server-clock-test-kit.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { holdDatabase } from "@/cli/drudgery-db/shared/database-lock.ts";
import { localDatabase } from "@/cli/drudgery-db/shared/database-names.mts";
import { dropDatabase, resetDatabase } from "@/cli/drudgery-db/shared/local-databases.ts";
import { startServer } from "@/cli/drudgery-db/shared/start-server.ts";

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  startServer();
  const database = localDatabase("server", ROOT);
  const hold = await holdDatabase(database);
  try {
    await resetDatabase(database);
    project.provide("testClockOffset", await startTestClock(database.url));
  } catch (error) {
    await hold.release();
    throw error;
  }
  return async () => {
    try {
      await dropDatabase(database);
    } finally {
      await hold.release();
    }
  };
}
