import process from "node:process";
import { z } from "zod";
import { reportFailure, reportUsage } from "#scripts/development/steps.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { DatabaseInUseError, holdDatabase } from "./database-lock.ts";
import {
  DATABASE_ROLES,
  type DatabaseRole,
  developmentDatabase,
  type LocalDatabase,
  localDatabase,
} from "./database-names.mts";
import { resetDatabase } from "./local-databases.ts";

const ROLE = z.enum(DATABASE_ROLES).default("dev");

async function resetRole(role: DatabaseRole): Promise<void> {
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
    reportFailure(error);
  }
} else {
  reportUsage(`mise run db:reset [${DATABASE_ROLES.join("|")}]`);
}
