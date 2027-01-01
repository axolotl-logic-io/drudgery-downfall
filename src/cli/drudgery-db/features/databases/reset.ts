import type { CommandAnswer } from "@/cli/base/command.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { holdDatabase } from "@/cli/drudgery-db/shared/database-lock.ts";
import {
  type DatabaseRole,
  developmentDatabase,
  type LocalDatabase,
  localDatabase,
} from "@/cli/drudgery-db/shared/database-names.mts";
import { resetDatabase, withAdvice } from "@/cli/drudgery-db/shared/local-databases.ts";

async function resetTestDatabase(database: LocalDatabase): Promise<void> {
  const hold = await holdDatabase(database);
  try {
    await resetDatabase(database);
  } finally {
    await hold.release();
  }
}

async function resetRole(role: DatabaseRole): Promise<CommandAnswer> {
  const database = role === "dev" ? developmentDatabase(ROOT) : localDatabase(role, ROOT);
  await withAdvice(
    `The ${role} database wasn't reset: check that Docker is running, then run npx drudgery-db up.`,
    "reset",
    () => (role === "dev" ? resetDatabase(database) : resetTestDatabase(database)),
  );
  return {
    text: `Reset the ${role} database ${database.name} and migrated it.`,
    data: { role, database: database.name },
  };
}

export { resetRole };
