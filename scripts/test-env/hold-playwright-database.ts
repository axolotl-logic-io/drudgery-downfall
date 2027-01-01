import { once } from "node:events";
import process from "node:process";
import { ROOT } from "@/cli/base/repository-root.mts";
import { DatabaseInUseError, holdDatabase } from "@/cli/drudgery-db/shared/database-lock.ts";
import { localDatabase } from "@/cli/drudgery-db/shared/database-names.mts";
import { dropDatabase, resetDatabase } from "@/cli/drudgery-db/shared/local-databases.ts";
import { startServer } from "@/cli/drudgery-db/shared/start-server.ts";

async function holdPlaywrightDatabase(): Promise<void> {
  const database = localDatabase("playwright", ROOT);
  const inputClosed = once(process.stdin.resume(), "end");
  process.stdout.on("error", () => undefined);
  // Playwright signals the site's whole process group. This outlives the site, to
  // drop the database.
  process.on("SIGTERM", () => undefined);
  startServer();
  const hold = await holdDatabase(database, process.ppid);
  try {
    process.stdout.write("held\n");
    await resetDatabase(database);
    process.stdout.write("reset\n");
    await inputClosed;
    await dropDatabase(database);
  } finally {
    await hold.release();
  }
}

try {
  await holdPlaywrightDatabase();
} catch (error) {
  if (!(error instanceof DatabaseInUseError)) {
    throw error;
  }
  console.error(error.message);
  process.stdin.destroy();
  process.exitCode = 1;
}
