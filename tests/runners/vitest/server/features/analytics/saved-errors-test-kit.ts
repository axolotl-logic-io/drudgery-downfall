import { eq, getTableColumns } from "drizzle-orm";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { getDb } from "@/server/shared/db/client.ts";
import {
  errorEvents,
  errorGroups,
} from "@/server/shared/db/tables/tracked-errors.ts";

interface SavedErrors {
  readonly group: typeof errorGroups.$inferSelect;
  readonly event: typeof errorEvents.$inferSelect;
}

/** A name that no other test uses, so that each test finds its own rows. */
function newErrorName(): string {
  const letters = crypto
    .randomUUID()
    .replaceAll(/[\d-]/gu, (character) =>
      character === "-" ? "" : String.fromCharCode(103 + Number(character)),
    );
  return `${letters}Error`;
}

function namedError(name: string, message = "It broke"): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

async function savedErrors(name: string): Promise<SavedErrors[]> {
  await afterTasksDone();
  return await getDb()
    .select({
      group: getTableColumns(errorGroups),
      event: getTableColumns(errorEvents),
    })
    .from(errorGroups)
    .innerJoin(errorEvents, eq(errorEvents.groupId, errorGroups.id))
    .where(eq(errorGroups.name, name))
    .orderBy(errorEvents.at);
}

export { namedError, newErrorName, savedErrors };
