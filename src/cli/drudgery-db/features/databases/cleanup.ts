import type { CommandAnswer } from "@/cli/base/command.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import {
  developmentDatabase,
  type LocalDatabase,
} from "@/cli/drudgery-db/shared/database-names.mts";
import {
  abandonedDatabases,
  dropDatabase,
  withAdvice,
} from "@/cli/drudgery-db/shared/local-databases.ts";

async function cleanUpDatabases(shouldDrop: boolean): Promise<LocalDatabase[]> {
  const abandoned = await abandonedDatabases(developmentDatabase(ROOT));
  if (shouldDrop) {
    for await (const each of abandoned) {
      await dropDatabase(each);
    }
  }
  return abandoned;
}

function cleanupText(abandoned: readonly LocalDatabase[], wereDropped: boolean): string {
  if (abandoned.length === 0) {
    return "Every worktree with a local database still exists.";
  }
  const lines = abandoned.map(
    ({ name, checkout }) =>
      `${wereDropped ? "Dropped " : ""}${name}: ${checkout} no longer exists.`,
  );
  if (!wereDropped) {
    lines.push("To drop these databases, run npx drudgery-db cleanup --drop.");
  }
  return lines.join("\n");
}

async function cleanUp(shouldDrop: boolean): Promise<CommandAnswer> {
  const abandoned = await withAdvice(
    "The databases weren't checked. The error is above.",
    "cleanup",
    () => cleanUpDatabases(shouldDrop),
  );
  return {
    text: cleanupText(abandoned, shouldDrop),
    data: {
      dropped: shouldDrop,
      databases: abandoned.map(({ name, checkout }) => ({ name, checkout })),
    },
  };
}

export { cleanUp };
