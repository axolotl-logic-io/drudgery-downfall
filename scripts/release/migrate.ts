// Applies the release's migrations to the production database. The release
// workflow runs this after the new build passes its checks and before it goes
// live, so the site that is already live runs on the migrated database until
// then. Nothing checks that it can: a migration that drops or renames
// something the live site uses can break it until Go live finishes.

import process from "node:process";
import { DrizzleQueryError } from "drizzle-orm/errors";
import pg from "pg";
import { applyMigrations, migrationState } from "#scripts/db/migrations.ts";
import { readDatabaseUrlForTooling } from "#src/server/shared/env.ts";

// Where a migration failed: PostgreSQL's code for the failure, and the table and
// constraint. The log is public, so it leaves out the message, which can quote a
// value or name the database's user, and prints nothing for any other error.
function printDatabaseError(failure: unknown): void {
  let error = failure;
  if (error instanceof DrizzleQueryError) {
    error = error.cause;
  }
  if (error instanceof pg.DatabaseError) {
    const { code, table, constraint } = error;
    console.error({ code, table, constraint });
  }
}

async function migrateRelease(): Promise<void> {
  const databaseUrl = readDatabaseUrlForTooling();
  if (databaseUrl === "") {
    throw new Error("Set the production database connection for the release.");
  }

  const folder = "drizzle";
  const state = await migrationState(databaseUrl, folder).catch(
    (error: unknown) => {
      throw new Error(
        "The release could not verify the applied migration history.",
        { cause: error },
      );
    },
  );
  if (state === "current") {
    console.log("The required migrations are already applied.");
    return;
  }
  if (state === "diverged") {
    throw new Error("The applied migration history differs from this release.");
  }

  await applyMigrations(databaseUrl, folder).catch((error: unknown) => {
    throw new Error("Applying the pending migrations failed.", {
      cause: error,
    });
  });
  const verified = await migrationState(databaseUrl, folder).catch(
    (error: unknown) => {
      throw new Error(
        "The release could not verify the applied migration history.",
        { cause: error },
      );
    },
  );
  if (verified !== "current") {
    throw new Error(
      "The required migrations are still missing after migration.",
    );
  }
  console.log("Applied and verified the required migrations.");
}

try {
  await migrateRelease();
} catch (error) {
  if (error instanceof Error) {
    console.error(error.message);
    printDatabaseError(error.cause);
  }
  process.exitCode = 1;
}
