// A new grimoire with empty Tasks and Ideas passages.

import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { GrimoireName } from "@/domain/grimoires/grimoire-name.ts";
import type { UserId } from "@/domain/ids.ts";
import { startGrimoire } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { seedPassages } from "@/server/db/features/passages/seed-passages.ts";
import { inTransaction } from "@/server/db/shared/client.ts";
import { requireTestCondition } from "../test-condition.ts";

async function createGrimoire(
  owner: UserId,
  name: GrimoireName,
  options: { readonly startingContext?: string } = {},
): Promise<Grimoire> {
  const quest = await startGrimoire(owner, name, {
    ...options,
    submissionId: crypto.randomUUID(),
    templateId: "blank",
  });
  requireTestCondition(quest !== undefined, "The grimoire was made");
  await inTransaction((tx) =>
    seedPassages(tx, quest.id, [
      { name: "Tasks", type: "task" },
      { name: "Ideas", type: "task" },
    ]),
  );
  return quest;
}

export { createGrimoire };
