import { DrizzleQueryError } from "drizzle-orm/errors";
import pg from "pg";
import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { applyMigrations, type MigrationState, migrationState } from "@/cli/shared/migrations.ts";
import { readDatabaseUrlForTooling } from "@/server/shared/env.ts";

const FOLDER = "drizzle";

// The message that pg gives a connection that took too long. It has no code.
const CONNECTION_TIMED_OUT = "timeout expired";

// The log is public, and the message can quote a value or name the user or host.
function databaseDetails(failure: unknown): string {
  const error = failure instanceof DrizzleQueryError ? failure.cause : failure;
  if (error instanceof pg.DatabaseError) {
    const { code, table, constraint } = error;
    return `\n${JSON.stringify({ code, table, constraint })}`;
  }
  if (!(error instanceof Error)) {
    return "";
  }
  if (error.message === CONNECTION_TIMED_OUT) {
    return "\nThe database took too long to accept the connection.";
  }
  return "code" in error ? `\n${JSON.stringify({ code: error.code })}` : "";
}

async function orStop<T>(work: Promise<T>, message: string): Promise<T> {
  try {
    return await work;
  } catch (error) {
    throw new CommandError(`${message}${databaseDetails(error)}`, { cause: error });
  }
}

function verifiedState(databaseUrl: string): Promise<MigrationState> {
  return orStop(
    migrationState(databaseUrl, FOLDER),
    "The release could not verify the applied migration history.",
  );
}

/** Applies the pending migrations in the current folder's checkout to DATABASE_URL. */
async function migrateRelease(): Promise<CommandAnswer> {
  const databaseUrl = readDatabaseUrlForTooling();
  if (databaseUrl === "") {
    throw new CommandError("Set DATABASE_URL to the production database for the release.");
  }
  const state = await verifiedState(databaseUrl);
  if (state === "current") {
    return { text: "The required migrations are already applied.", data: { applied: false } };
  }
  if (state === "diverged") {
    throw new CommandError("The applied migration history differs from this release.");
  }
  await orStop(applyMigrations(databaseUrl, FOLDER), "Applying the pending migrations failed.");
  if ((await verifiedState(databaseUrl)) !== "current") {
    throw new CommandError("The required migrations are still missing after migration.");
  }
  return { text: "Applied and verified the required migrations.", data: { applied: true } };
}

export { migrateRelease };
