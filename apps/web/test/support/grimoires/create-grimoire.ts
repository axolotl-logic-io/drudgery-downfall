// A new grimoire with empty Tasks and Ideas passages.

import { eq } from "drizzle-orm";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { GrimoireName } from "@/domain/features/grimoires/grimoire-name.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { startGrimoire } from "@/server/features/grimoires/grimoire-writes.ts";
import { startingPassageParts } from "@/server/features/passages/seed-passages.ts";
import { inTransaction } from "@/server/shared/db/client.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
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
  await inTransaction(async (tx) => {
    const made = tx
      .$with("quest")
      .as(
        tx
          .select({ id: quests.id })
          .from(quests)
          .where(eq(quests.id, quest.id)),
      );
    const parts = startingPassageParts(tx, "quest", [
      { name: "Tasks", type: "task" },
      { name: "Ideas", type: "task" },
    ]);
    await tx
      .with(made, ...parts)
      .select()
      .from(made);
  });
  return quest;
}

export { createGrimoire };
