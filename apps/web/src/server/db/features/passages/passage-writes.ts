// Adds a passage to a quest, and changes one's settings: its name, its kind,
// its word goal and the quest it is in.
import { and, eq, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import {
  LIST_PASSAGE_KIND,
  type NamedPassageSettings,
  type Passage,
  type PassageId,
  type PassageNameConflict,
  type PassageSettings,
} from "@/domain/passages/passage.ts";
import { recordEvents } from "@/server/db/features/experience/experience-writes.ts";
import { findPassageNameConflict } from "@/server/db/features/passages/passage-name-reads.ts";
import {
  readPassage,
  toPassage,
} from "@/server/db/features/passages/passage-reads.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { lockGrimoires } from "@/server/db/shared/grimoire-write-lock.ts";
import {
  grimoireOpenTo,
  passageChangeOpenTo,
  passageOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passageChanges } from "@/server/db/tables/passage-changes.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { convertTasks } from "./convert-tasks.ts";
import { lockItems, moveItems } from "./passage-moves.ts";
import { arrivingPassagePlacement } from "./passage-pin-writes.ts";

interface PassageEdit {
  readonly listId?: PassageId | undefined;
  readonly destination?: GrimoireId | undefined;
}

// Who saves a passage, the quest it is in, and the quest it goes to, which is
// the same one unless it moves.
interface PassageSave {
  readonly user: UserId;
  readonly questId: GrimoireId;
  readonly destination: GrimoireId;
}

// Whether the quest that gains the passage is open to the save's user, once
// it is locked.
async function isDestinationOpen(
  tx: Transaction,
  { user, destination }: PassageSave,
): Promise<boolean> {
  const open = await tx
    .select({ id: quests.id })
    .from(quests)
    .where(and(eq(quests.id, destination), grimoireOpenTo(user)));
  return open.length > 0;
}

async function updatePassage(
  tx: Transaction,
  { user, questId }: PassageSave,
  id: PassageId,
  values: Partial<typeof passages.$inferInsert>,
): Promise<Passage | "missing"> {
  const [updated] = await tx
    .update(passages)
    .set(values)
    .where(
      and(
        eq(passages.questId, questId),
        eq(passages.id, id),
        passageOpenTo(user),
      ),
    )
    .returning();
  if (updated === undefined) {
    return "missing";
  }
  return toPassage(updated);
}

// Changes a passage that contains tasks. Only these can change kind or quest.
async function changeListPassage(
  tx: Transaction,
  save: PassageSave,
  current: Passage,
  settings: PassageSettings,
): Promise<Passage | "missing"> {
  const { user, questId, destination } = save;
  const { id } = current;
  const from = LIST_PASSAGE_KIND.safeParse(current.type).data;
  if (from === undefined) {
    return "missing";
  }
  const isChangingGrimoire = destination !== questId;
  if (from === settings.type && !isChangingGrimoire) {
    return await updatePassage(tx, save, id, settings);
  }
  const items = await lockItems(tx, user, { questId, listId: id });
  // Items that become tasks in another quest convert once they're there, so
  // they take that quest's task numbers.
  const shouldConvertAfterMove =
    isChangingGrimoire && from !== "task" && settings.type === "task";
  if (!shouldConvertAfterMove) {
    await convertTasks(tx, { user, questId }, items, {
      from,
      to: settings.type,
    });
  }
  if (isChangingGrimoire) {
    // The parent and all its items change quests in this transaction.
    await tx.execute(
      sql`set constraints list_items_quest_id_list_id_lists_quest_id_id_fk deferred`,
    );
    await moveItems(
      tx,
      user,
      { source: questId, destination },
      {
        ids: items.map(({ id: itemId }) => itemId),
        areNumbered: settings.type === "task" && !shouldConvertAfterMove,
      },
    );
  }
  if (shouldConvertAfterMove) {
    await convertTasks(tx, { user, questId: destination }, items, {
      from,
      to: "task",
    });
  }
  // Undoing an earlier change would bring back items of the old type or quest.
  await tx
    .update(passageChanges)
    .set({ inverse: null })
    .where(and(eq(passageChanges.listId, id), passageChangeOpenTo(user)));
  if (!isChangingGrimoire) {
    return await updatePassage(tx, save, id, settings);
  }
  // A list keeps its pin in its quest, and arrives in another as a new list
  // does.
  const placement = await arrivingPassagePlacement(tx, destination);
  return await updatePassage(tx, save, id, {
    ...settings,
    ...placement,
    questId: destination,
    pinnedRow: null,
  });
}

async function addPassage(
  tx: Transaction,
  { user, questId }: PassageSave,
  { wordGoal, ...settings }: NamedPassageSettings,
): Promise<Passage> {
  const placement = await arrivingPassagePlacement(tx, questId);
  const [added] = await tx
    .insert(passages)
    .values({
      ...settings,
      ...placement,
      questId,
      ...(settings.type === "essay" && { essayWordGoal: wordGoal }),
    })
    .returning();
  if (added === undefined) {
    throw new Error("Inserting a list returned no list");
  }
  if (settings.type === "essay") {
    await recordEvents(tx, { user, questId }, "adding", [added.id]);
  }
  return toPassage(added);
}

// Adds a passage to the quest, or, with a listId, changes that one and moves
// it to the destination. An essay stays in its quest and stays an essay.
// Undefined when the passage or a quest isn't open to user.
async function savePassage(
  user: UserId,
  questId: GrimoireId,
  settings: NamedPassageSettings,
  { listId, destination = questId }: PassageEdit = {},
): Promise<Passage | PassageNameConflict | undefined> {
  const { name, type, wordGoal } = settings;
  const save = { user, questId, destination };
  // A passage moves only to an Active quest.
  const active: GrimoireId[] = [];
  if (destination !== questId) {
    if (listId === undefined || type === "essay") {
      return undefined;
    }
    active.push(destination);
  }
  const ids = [questId, destination];
  const saved = await writeTransaction(
    "savePassage",
    async (tx): Promise<Passage | PassageNameConflict | "missing"> => {
      if ((await lockGrimoires(tx, user, ids, { active })) === "missing") {
        return "missing";
      }
      let current: Passage | undefined;
      if (listId !== undefined) {
        current = await readPassage(tx, user, questId, listId);
        if (current === undefined) {
          return "missing";
        }
      }
      const isArriving = current === undefined || destination !== questId;
      if (isArriving && !(await isDestinationOpen(tx, save))) {
        return "missing";
      }
      // A list moving to another quest takes its name there.
      const conflict = await findPassageNameConflict(
        tx,
        destination,
        name,
        listId,
      );
      if (conflict !== undefined) {
        return conflict;
      }
      if (current === undefined) {
        return await addPassage(tx, save, settings);
      }
      if (type !== "essay") {
        return await changeListPassage(tx, save, current, { name, type });
      }
      if (current.type !== "essay") {
        return "missing";
      }
      return await updatePassage(tx, save, current.id, {
        name,
        essayWordGoal: wordGoal,
      });
    },
  );
  if (saved === "missing") {
    return undefined;
  }
  if ("id" in saved) {
    expireReads({ accounts: [user], quests: ids });
  }
  return saved;
}

export { savePassage };
