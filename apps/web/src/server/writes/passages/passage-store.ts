import { and, asc, eq, sql } from "drizzle-orm";
import {
  passageChangeOpenTo,
  passageOpenTo,
  spellOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { lockAccountForWrite } from "@/server/writes/accounts/users-store.ts";
import {
  type Database,
  getDb,
  inTransaction,
  type Transaction,
} from "@/server/infrastructure/db/client.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { passageChanges } from "@/server/infrastructure/db/tables/passage-changes.ts";
import { passages, spells } from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { recordEvents } from "@/server/writes/experience/experience-store.ts";
import { keepGrimoireRead } from "@/server/reads/grimoires/grimoire-reads.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import { convertSpells } from "./convert-spells.ts";
import { grimoireTodayOf, SPELL_COLUMNS } from "@/server/shared/grimoires/grimoire-today.ts";
import {
  type NamedPassageSettings,
  PASSAGE_ID,
  PASSAGE_KIND,
  type PassageId,
  type PassageKind,
  SPELL_PASSAGE_KIND,
  type StartingPassage,
  spellText,
} from "@/shared/domain/passages/passage.ts";
import {
  lockPassageGrimoires,
  moveItemHistory,
  reserveTaskNumbers,
} from "./passage-moves.ts";
import {
  findPassageNameConflict,
  type PassageNameConflict,
} from "@/server/reads/passages/passage-name-store.ts";
import { arrivingPassagePlacement } from "./passage-pin-store.ts";

interface Passage {
  readonly id: PassageId;
  readonly name: string;
  readonly type: PassageKind;
  readonly position: number;
  readonly version: number;
}

function toPassage(row: typeof passages.$inferSelect): Passage {
  return {
    name: row.name,
    type: PASSAGE_KIND.parse(row.type),
    id: PASSAGE_ID.parse(row.id),
    position: row.position,
    version: row.version,
  };
}

// Gives a new quest its starting lists and items in order, with consecutive
// task numbers. The first list starts pinned. Starting items earn no
// experience.
async function seedPassages(
  tx: Transaction,
  questId: GrimoireId,
  starting: readonly StartingPassage[],
): Promise<void> {
  if (starting.length === 0) {
    return;
  }
  const inserted = await tx
    .insert(passages)
    .values(
      starting.map(({ name, type }, position) => {
        let pinnedPosition: number | null = null;
        if (position === 0) {
          pinnedPosition = 0;
        }
        return { name, type, questId, position, pinnedPosition };
      }),
    )
    .returning({ id: passages.id, position: passages.position });
  const ids = new Map(inserted.map(({ id, position }) => [position, id]));
  const taskCount = starting
    .filter(({ type }) => type === "task")
    .reduce((count, { items }) => count + (items?.length ?? 0), 0);
  let nextTaskNumber = 0;
  if (taskCount > 0) {
    nextTaskNumber = await reserveTaskNumbers(tx, questId, taskCount);
  }
  const rows = starting.flatMap(({ items, type }, passagePosition) => {
    const listId = ids.get(passagePosition);
    if (listId === undefined) {
      throw new Error("Inserting a starting list returned no list");
    }
    return (items ?? []).map(({ text, day }, position) => {
      let taskNumber: number | undefined;
      if (type === "task") {
        taskNumber = nextTaskNumber;
        nextTaskNumber += 1;
      }
      return { questId, listId, position, text, day, taskNumber };
    });
  });
  if (rows.length > 0) {
    await tx.insert(spells).values(rows);
  }
}

async function readPassages(
  user: UserId,
  questId: GrimoireId,
): Promise<Passage[]> {
  "use cache";
  keepGrimoireRead(user, questId);
  return await withAppErrors("readLists", async () => {
    const rows = await getDb()
      .select()
      .from(passages)
      .where(and(eq(passages.questId, questId), passageOpenTo(user)))
      .orderBy(passages.position);
    return rows.map(toPassage);
  });
}

async function readGrimoirePassage(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<Passage | undefined> {
  "use cache";
  keepGrimoireRead(user, questId);
  return await withAppErrors("read quest list", () =>
    readPassage(getDb(), user, questId, listId),
  );
}

async function readPassage(
  db: Database,
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<Passage | undefined> {
  const [row] = await db
    .select()
    .from(passages)
    .where(
      and(
        eq(passages.questId, questId),
        eq(passages.id, listId),
        passageOpenTo(user),
      ),
    );
  if (row === undefined) {
    return undefined;
  }
  return toPassage(row);
}

interface PassageEdit {
  readonly listId?: PassageId | undefined;
  readonly destination?: GrimoireId | undefined;
}

function savePassage(
  user: UserId,
  questId: GrimoireId,
  settings: NamedPassageSettings,
  edit?: {
    readonly listId?: PassageId | undefined;
    readonly destination?: undefined;
  },
): Promise<Passage | PassageNameConflict | "invalid-text" | undefined>;
function savePassage(
  user: UserId,
  questId: GrimoireId,
  settings: NamedPassageSettings,
  edit: PassageEdit,
): Promise<Passage | PassageNameConflict | "invalid-text" | undefined>;
async function savePassage(
  user: UserId,
  questId: GrimoireId,
  { wordGoal, ...settings }: NamedPassageSettings,
  { listId, destination = questId }: PassageEdit = {},
): Promise<Passage | PassageNameConflict | "invalid-text" | undefined> {
  const saved = await withAppErrors("saveList", () =>
    inTransaction(async (tx) => {
      if (!(await lockAccountForWrite(tx, user))) {
        return;
      }
      const across = destination !== questId;
      const locked = await lockPassageGrimoires(tx, user, [
        questId,
        destination,
      ]);
      if (across) {
        if (
          listId === undefined ||
          settings.type === "essay" ||
          locked.length !== 2 ||
          !locked.some(
            ({ id, status }) => id === destination && status === "active",
          )
        ) {
          return;
        }
      } else if (locked.length === 0) {
        return;
      }
      let current: Passage | undefined;
      if (listId !== undefined) {
        current = await readPassage(tx, user, questId, listId);
        if (current === undefined) {
          return;
        }
      }
      // A list moving to another quest takes its name there.
      const conflict = await findPassageNameConflict(
        tx,
        destination,
        settings.name,
        listId,
      );
      if (conflict !== undefined) {
        return conflict;
      }
      if (current !== undefined) {
        const { id } = current;
        if (settings.type === "essay") {
          if (current.type !== "essay") {
            return;
          }
          const [renamed] = await tx
            .update(passages)
            .set({ name: settings.name, essayWordGoal: wordGoal })
            .where(eq(passages.id, id))
            .returning();
          if (renamed !== undefined) {
            return toPassage(renamed);
          }
          return;
        }
        // Only passages that contain spells can change kind.
        const from = SPELL_PASSAGE_KIND.safeParse(current.type).data;
        if (from === undefined) {
          return;
        }
        const items = await tx
          .select(SPELL_COLUMNS)
          .from(spells)
          .where(and(eq(spells.listId, id), spellOpenTo(user)))
          .orderBy(asc(spells.position), asc(spells.id))
          .for("update");
        let conversion: "saved" | "invalid-text" = "saved";
        const becomesTask =
          across && from !== "task" && settings.type === "task";
        if (!becomesTask) {
          conversion = await convertSpells(tx, { user, questId }, items, {
            from,
            to: settings.type,
          });
        } else if (
          items.some(({ text }) => !spellText("task").safeParse(text).success)
        ) {
          conversion = "invalid-text";
        }
        if (conversion !== "saved") {
          return conversion;
        }
        if (across) {
          // The parent and all its items change quests in this transaction.
          await tx.execute(
            sql`set constraints list_items_quest_id_list_id_lists_quest_id_id_fk deferred`,
          );
          let first: number | undefined;
          if (settings.type === "task" && !becomesTask && items.length > 0) {
            first = await reserveTaskNumbers(tx, destination, items.length);
          }
          await Promise.all(
            items.map(async (item, index) => {
              let taskNumber: number | null = null;
              if (first !== undefined) {
                taskNumber = first + index;
              }
              await moveItemHistory(
                tx,
                { source: questId, destination },
                item,
                taskNumber,
              );
              let day: ReturnType<typeof grimoireTodayOf> | undefined;
              if (from !== "date" && settings.type === "date") {
                day = grimoireTodayOf(destination);
              }
              await tx
                .update(spells)
                .set({
                  day,
                  questId: destination,
                  taskNumber,
                  movedAt: sql`now()`,
                })
                .where(and(eq(spells.id, item.id), spellOpenTo(user)));
            }),
          );
          if (becomesTask) {
            await convertSpells(tx, { user, questId: destination }, items, {
              from,
              to: "task",
            });
          }
        }
        if (current.type !== settings.type || across) {
          // Undoing an earlier change would bring back items of the old
          // type.
          await tx
            .update(passageChanges)
            .set({ inverse: null })
            .where(
              and(eq(passageChanges.listId, id), passageChangeOpenTo(user)),
            );
        }
        let { position } = current;
        // A list keeps its pin in its quest, and arrives in another as a
        // new list does.
        let pinnedPosition: number | null | undefined;
        let pinnedRow: null | undefined;
        if (across) {
          pinnedRow = null;
          ({ position, pinnedPosition } = await arrivingPassagePlacement(
            tx,
            destination,
          ));
        }
        const [updated] = await tx
          .update(passages)
          .set({
            ...settings,
            questId: destination,
            position,
            pinnedPosition,
            pinnedRow,
          })
          .where(
            and(
              eq(passages.questId, questId),
              eq(passages.id, id),
              passageOpenTo(user),
            ),
          )
          .returning();
        if (updated !== undefined) {
          return toPassage(updated);
        }
        return;
      }
      const { position, pinnedPosition } = await arrivingPassagePlacement(
        tx,
        questId,
      );
      const [added] = await tx
        .insert(passages)
        .values({
          ...settings,
          questId,
          position,
          pinnedPosition,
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
    }),
  );
  if (typeof saved === "object" && "id" in saved) {
    expireReads({ accounts: [user], quests: [questId, destination] });
  }
  return saved;
}

export type { Passage };
export {
  readGrimoirePassage,
  readPassage,
  readPassages,
  savePassage,
  seedPassages,
  toPassage,
};
