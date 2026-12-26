// This can erase a worktree's data: a database with a migration that the
// worktree lacks or changed is dropped and made afresh. pb_dev is never
// dropped.
import process from "node:process";
import { ROOT } from "#scripts/repository-root.mts";
import { developmentDatabase, type LocalDatabase } from "./database-names.mts";
import {
  doesDatabaseExist,
  migrateDatabase,
  resetDatabase,
  WrongServerError,
} from "./local-databases.ts";
import { migrationState } from "./migrations.ts";

async function prepareDatabase(
  database: LocalDatabase,
): Promise<"ready" | "reset" | "refused"> {
  if (!(await doesDatabaseExist(database))) {
    await resetDatabase(database);
    return "ready";
  }
  const state = await migrationState(database.url);
  if (state === "current") {
    return "ready";
  }
  if (state === "pending") {
    await migrateDatabase(database);
    if ((await migrationState(database.url)) === "current") {
      return "ready";
    }
  }
  if (database.checkout === undefined) {
    return "refused";
  }
  await resetDatabase(database);
  return "reset";
}

if (import.meta.main) {
  try {
    const database = developmentDatabase(ROOT);
    const outcome = await prepareDatabase(database);
    if (outcome === "refused") {
      console.error(
        `${database.name} has a migration that this checkout lacks or has changed. Its data is still there. To erase the data and migrate the database afresh, run mise run db:reset.`,
      );
      process.exitCode = 1;
    } else if (outcome === "reset") {
      console.log(
        `Reset ${database.name}: it had a migration that this checkout lacks or has changed, so its data is gone. Only this checkout uses this database.`,
      );
    } else {
      console.log(`${database.name} has this checkout's migrations.`);
    }
  } catch (error) {
    if (error instanceof WrongServerError) {
      console.error(error.message);
    } else {
      console.error(
        "The development database is unavailable or its migrations failed: check that Docker is running, then run mise run setup.",
        error,
      );
    }
    process.exitCode = 1;
  }
}

export { prepareDatabase };
