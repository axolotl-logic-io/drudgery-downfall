// `mise run db:reset [dev|server|playwright]`: drops the local
// database for that role, this checkout's development one by default, and makes
// it afresh with the checkout's migrations and no rows. Refuses a test database
// that a run is using. The test suites reset their own.
import process from "node:process";
import { z } from "zod";
import { ROOT } from "#scripts/repository-root.mts";
import { DatabaseInUseError, holdDatabase } from "./database-lock.ts";
import {
  developmentDatabase,
  type LocalDatabase,
  localDatabase,
} from "./database-names.ts";
import { resetDatabase } from "./local-databases.ts";

const ROLES = ["dev", "server", "playwright"] as const;
const ROLE = z.enum(ROLES).default("dev");

async function resetRole(role: (typeof ROLES)[number]): Promise<void> {
  let database: LocalDatabase;
  if (role === "dev") {
    database = developmentDatabase(ROOT);
    await resetDatabase(database);
  } else {
    database = localDatabase(role);
    const hold = await holdDatabase(database);
    try {
      await resetDatabase(database);
    } finally {
      await hold.release();
    }
  }
  console.log(`Reset the ${role} database ${database.name} and migrated it.`);
}

const [requested, ...rest] = process.argv.slice(2);
const parsed = ROLE.safeParse(requested);
if (parsed.success && rest.length === 0) {
  try {
    await resetRole(parsed.data);
  } catch (error) {
    if (!(error instanceof DatabaseInUseError)) {
      throw error;
    }
    console.error(error.message);
    process.exitCode = 1;
  }
} else {
  console.error(`Usage: mise run db:reset [${ROLES.join("|")}]`);
  process.exitCode = 2;
}
