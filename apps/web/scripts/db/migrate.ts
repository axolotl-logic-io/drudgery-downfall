// `mise run //apps/web:db:migrate`: makes the development database
// if it's missing, and gives it this checkout's migrations.
//
// This can erase the development data. Every checkout shares the database,
// and Drizzle's migrator only adds migrations newer than the last one
// applied. So when the database has a migration that this checkout lacks or
// has changed, it is dropped and migrated afresh. That happens after
// switching to a branch without another branch's new migration, and after a
// rebase renumbers or edits one. `setup`, `dev` and `sign-in-link` run this
// first, in every checkout.
import process from "node:process";
import { type LocalDatabase, localDatabase } from "./database-names.ts";
import {
  doesDatabaseExist,
  migrateDatabase,
  resetDatabase,
  WrongServerError,
} from "./local-databases.ts";
import { migrationState } from "./migrations.ts";

// Brings the database to the checkout's migrations. "reset" means that this
// dropped a database with a different history, and its data with it.
async function prepareDatabase(
  database: LocalDatabase,
): Promise<"ready" | "reset"> {
  if (!(await doesDatabaseExist(database))) {
    await resetDatabase(database);
    return "ready";
  }
  const state = await migrationState(database.url);
  if (state === "current") {
    return "ready";
  }
  if (state === "diverged") {
    await resetDatabase(database);
    return "reset";
  }
  await migrateDatabase(database);
  if ((await migrationState(database.url)) !== "current") {
    await resetDatabase(database);
    return "reset";
  }
  return "ready";
}

if (import.meta.main) {
  try {
    const database = localDatabase("dev");
    if ((await prepareDatabase(database)) === "reset") {
      console.log(
        `Reset ${database.name}: it had a migration that this checkout lacks or has changed, so its data is gone. Every checkout shares this database, so switching between branches with different migrations resets it.`,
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
