// A new grimoire with empty Tasks and Ideas passages, Tasks pinned.

import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireName } from "@/domain/features/grimoires/grimoire-name.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { startGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { requireTestCondition } from "./condition-test-kit.ts";

async function createGrimoire(
  owner: UserId,
  name: GrimoireName,
  options: { readonly startingContext?: string } = {},
): Promise<Grimoire> {
  const grimoireId = await startGrimoire(owner, name, {
    ...options,
    submissionId: crypto.randomUUID(),
  });
  requireTestCondition(grimoireId !== undefined, "The grimoire was made");
  await getDb()
    .insert(passages)
    .values([
      {
        grimoireId,
        name: "Tasks",
        type: "task",
        position: 0,
        pinnedPosition: 0,
      },
      { grimoireId, name: "Ideas", type: "task", position: 1 },
    ]);
  const grimoire = await getGrimoire(owner, grimoireId);
  requireTestCondition(grimoire !== undefined, "The grimoire can be read");
  return grimoire;
}

export { createGrimoire };
