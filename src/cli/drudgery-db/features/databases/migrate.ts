// This can erase a worktree's data: a database with a migration that the
// worktree lacks or changed is dropped and made afresh. pb_dev is never
// dropped.
import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import {
  developmentDatabase,
  type LocalDatabase,
} from "@/cli/drudgery-db/shared/database-names.mts";
import {
  doesDatabaseExist,
  migrateDatabase,
  resetDatabase,
  withAdvice,
} from "@/cli/drudgery-db/shared/local-databases.ts";
import { migrationState } from "@/cli/shared/migrations.ts";

async function prepareDatabase(database: LocalDatabase): Promise<"ready" | "reset" | "refused"> {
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

/** Migrates this checkout's development database, and says what happened. */
async function migrateDevelopmentDatabase(): Promise<CommandAnswer> {
  const database = developmentDatabase(ROOT);
  const { name } = database;
  const outcome = await withAdvice(
    "The development database is unavailable or its migrations failed: check that Docker is running, then run npx drudgery-db setup.",
    "migrate",
    () => prepareDatabase(database),
  );
  if (outcome === "refused") {
    throw new CommandError(
      `${name} has a migration that this checkout lacks or has changed. Its data is still there. To erase the data and migrate the database afresh, run npx drudgery-db reset.`,
    );
  }
  return {
    text:
      outcome === "reset"
        ? `Reset ${name}: it had a migration that this checkout lacks or has changed, so its data is gone. Only this checkout uses this database.`
        : `${name} has this checkout's migrations.`,
    data: { database: name, outcome },
  };
}

export { migrateDevelopmentDatabase, prepareDatabase };
