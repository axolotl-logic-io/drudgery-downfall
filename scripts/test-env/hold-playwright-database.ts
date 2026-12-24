// Takes the Playwright test database for start-playwright-site.sh and resets
// it. Prints a line once it has the database and another once the reset is
// done, then keeps the database until its input closes. The script and the site
// server that replaces it hold the other end of that input, so it closes when
// they stop, however they stop.
import { once } from "node:events";
import process from "node:process";
import { DatabaseInUseError, holdDatabase } from "#scripts/db/database-lock.ts";
import { localDatabase } from "#scripts/db/database-names.ts";
import { resetDatabase } from "#scripts/db/local-databases.ts";

async function holdPlaywrightDatabase(): Promise<void> {
  const database = localDatabase("playwright");
  const inputClosed = once(process.stdin.resume(), "end");
  // A script that was killed no longer reads these lines. Its input has closed
  // too, so this process still finishes the reset and lets go.
  process.stdout.on("error", () => undefined);
  // Name the script's process, which becomes the site server.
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
  // The open input would keep this process running.
  process.stdin.destroy();
  process.exitCode = 1;
}
