import { once } from "node:events";
import process from "node:process";
import { DatabaseInUseError, holdDatabase } from "#scripts/db/database-lock.ts";
import { localDatabase } from "#scripts/db/database-names.mts";
import { resetDatabase } from "#scripts/db/local-databases.ts";

async function holdPlaywrightDatabase(): Promise<void> {
  const database = localDatabase("playwright");
  const inputClosed = once(process.stdin.resume(), "end");
  process.stdout.on("error", () => undefined);
  const hold = await holdDatabase(database, process.ppid);
  try {
    process.stdout.write("held\n");
    await resetDatabase(database);
    process.stdout.write("reset\n");
    await inputClosed;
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
