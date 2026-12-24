// `mise run //apps/web:db:reset [dev|server|playwright]`: drops the local
// database for that role, the development one by default, and makes it
// afresh with the checkout's migrations and no rows. Refuses a test database
// that a run is using. The test suites reset their own.
import process from "node:process";
import { z } from "zod";
import { DatabaseInUseError, holdDatabase } from "./database-lock.ts";
import { type DatabaseRole, localDatabase } from "./database-names.ts";
import { resetDatabase } from "./local-databases.ts";

const ROLES = ["dev", "server", "playwright"] as const;
const ROLE = z.enum(ROLES).default("dev");

async function resetRole(role: DatabaseRole): Promise<void> {
  const database = localDatabase(role);
  if (role === "dev") {
    await resetDatabase(database);
  } else {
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
  console.error(`Usage: mise run //apps/web:db:reset [${ROLES.join("|")}]`);
  process.exitCode = 2;
}
