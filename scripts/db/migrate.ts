// `mise run db:migrate`: makes this checkout's development database
// if it's missing, and gives it this checkout's migrations.
//
// This can erase a worktree's development data. Drizzle's migrator only adds
// migrations newer than the last one applied. So when a worktree's database
// has a migration that the worktree lacks or has changed, it is dropped and
// migrated afresh. That happens after switching to a branch without another
// branch's new migration, and after a rebase renumbers or edits one. The main
// checkout's pb_dev is never dropped here: this stops and names db:reset.
// `setup`, `dev` and `sign-in-link` run this first, in every checkout.
import process from "node:process";
import { ROOT } from "#scripts/repository-root.mts";
import { developmentDatabase, type LocalDatabase } from "./database-names.ts";
import {
  doesDatabaseExist,
  migrateDatabase,
  resetDatabase,
  WrongServerError,
} from "./local-databases.ts";
import { migrationState } from "./migrations.ts";

// Brings the database to the checkout's migrations. "reset" means that this
// dropped a worktree's database with a different history, and its data with
// it. "refused" means that another database has a different history and keeps
// its data.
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
      // The error may hold connection details, so it isn't printed.
      console.error(
        "The development database is unavailable or its migrations failed: check that Docker is running, then run mise run setup.",
      );
    }
    process.exitCode = 1;
  }
}

export { prepareDatabase };
