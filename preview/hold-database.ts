// Prepares the preview's database, and keeps other previews of this checkout
// away until its input closes. It prints the database's address once it has the
// lock, and "ready" once the database is.
import { once } from "node:events";
import process from "node:process";
import { ROOT } from "@/cli/base/repository-root.mts";
import { migrateDevelopmentDatabase } from "@/cli/drudgery-db/features/databases/migrate.ts";
import { DatabaseInUseError, holdDatabase } from "@/cli/drudgery-db/shared/database-lock.ts";
import { developmentDatabase, previewDatabase } from "@/cli/drudgery-db/shared/database-names.mts";
import { dropDatabase, resetDatabase } from "@/cli/drudgery-db/shared/local-databases.ts";
import { startServer } from "@/cli/drudgery-db/shared/start-server.ts";

async function serveDevelopmentDatabase(inputClosed: Promise<unknown>): Promise<void> {
  process.stdout.write(`${developmentDatabase(ROOT).url}\n`);
  const { text } = await migrateDevelopmentDatabase();
  console.error(text);
  process.stdout.write("ready\n");
  await inputClosed;
}

async function serveTemporaryDatabase(inputClosed: Promise<unknown>): Promise<void> {
  const database = previewDatabase(ROOT);
  process.stdout.write(`${database.url}\n`);
  await resetDatabase(database);
  process.stdout.write("ready\n");
  await inputClosed;
  await dropDatabase(database);
}

async function holdPreviewDatabase(kind: string | undefined): Promise<void> {
  // Only a caller that asks for a temporary database may lose its data.
  if (kind !== "development" && kind !== "temporary") {
    throw new Error("Choose the development or the temporary database");
  }
  const inputClosed = once(process.stdin.resume(), "end");
  process.stdout.on("error", () => undefined);
  // Ctrl+C and Playwright signal the whole process group. This outlives the
  // site, to drop the database.
  process.on("SIGINT", () => undefined);
  process.on("SIGTERM", () => undefined);
  startServer();
  // Both kinds of preview take the same lock, because both write to .next/.
  const hold = await holdDatabase(previewDatabase(ROOT), process.ppid);
  try {
    await (kind === "temporary"
      ? serveTemporaryDatabase(inputClosed)
      : serveDevelopmentDatabase(inputClosed));
  } finally {
    await hold.release();
  }
}

try {
  await holdPreviewDatabase(process.argv[2]);
} catch (error) {
  if (!(error instanceof DatabaseInUseError)) {
    throw error;
  }
  console.error(error.message);
  process.stdin.destroy();
  process.exitCode = 1;
}
