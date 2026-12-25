// `mise run db:cleanup [--drop]`: lists the development databases whose
// worktree no longer exists, and drops them only with --drop.
import process from "node:process";
import { reportUsage } from "#scripts/development/steps.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { developmentDatabase, type LocalDatabase } from "./database-names.ts";
import {
  abandonedDatabases,
  dropDatabase,
  WrongServerError,
} from "./local-databases.ts";

const DROP_FLAG = "--drop";

// The abandoned databases on database's server, after dropping them if asked.
async function cleanUpDatabases(
  database: LocalDatabase,
  shouldDrop: boolean,
): Promise<LocalDatabase[]> {
  const abandoned = await abandonedDatabases(database);
  if (shouldDrop) {
    for await (const each of abandoned) {
      await dropDatabase(each);
    }
  }
  return abandoned;
}

async function cleanUp(shouldDrop: boolean): Promise<void> {
  const abandoned = await cleanUpDatabases(
    developmentDatabase(ROOT),
    shouldDrop,
  );
  for (const { name, checkout } of abandoned) {
    if (shouldDrop) {
      console.log(`Dropped ${name}: ${checkout} no longer exists.`);
    } else {
      console.log(`${name}: ${checkout} no longer exists.`);
    }
  }
  if (abandoned.length === 0) {
    console.log("Every worktree with a development database still exists.");
  } else if (!shouldDrop) {
    console.log("To drop these databases, run mise run db:cleanup --drop.");
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const shouldDrop = args[0] === DROP_FLAG;
  if (args.length > Number(shouldDrop)) {
    reportUsage("mise run db:cleanup [--drop]");
  } else {
    try {
      await cleanUp(shouldDrop);
    } catch (error) {
      if (error instanceof WrongServerError) {
        console.error(error.message);
      } else {
        // The error may hold connection details, so it isn't printed.
        console.error(
          "The development database server is unavailable: check that Docker is running, then run mise run db:up.",
        );
      }
      process.exitCode = 1;
    }
  }
}

export { cleanUpDatabases };
