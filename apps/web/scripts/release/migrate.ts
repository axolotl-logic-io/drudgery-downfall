// Applies the release's migrations to the production database. The release
// workflow runs this after the new build passes its checks and before it goes
// live, so the site that is already live runs on the migrated database until
// then. Each migration has to work with both versions of the site.

import process from "node:process";
import { processSetting } from "../../../../scripts/node-environment.ts";
import { readDatabaseUrlForTooling } from "../../src/server/shared/env.ts";
import { applyMigrations, migrationState } from "../db/migrations.ts";

async function migrateRelease(): Promise<void> {
  const databaseUrl = readDatabaseUrlForTooling();
  if (databaseUrl === "") {
    throw new Error("Set the production database connection for the release.");
  }

  const folder = "drizzle";
  const state = await migrationState(databaseUrl, folder).catch(() => {
    throw new Error(
      "The release could not verify the applied migration history.",
    );
  });
  if (state === "current") {
    console.log("The required migrations are already applied.");
    return;
  }
  if (state === "diverged") {
    throw new Error("The applied migration history differs from this release.");
  }

  const isolated = processSetting("productionDatabaseIsolated");
  if (isolated !== "true") {
    throw new Error("Isolate production database access before migrating it.");
  }

  await applyMigrations(databaseUrl, folder).catch(() => {
    throw new Error("Applying the pending migrations failed.");
  });
  const verified = await migrationState(databaseUrl, folder).catch(() => {
    throw new Error(
      "The release could not verify the applied migration history.",
    );
  });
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
  // Messages above omit connection details and raw database errors.
  if (error instanceof Error) {
    console.error(error.message);
  }
  process.exitCode = 1;
}
