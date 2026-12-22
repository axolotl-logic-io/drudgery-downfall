import { and, asc, eq, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import {
  LIST_PASSAGE_KIND,
  type NamedPassageSettings,
  type Passage,
  type PassageId,
  type PassageNameConflict,
  type StartingPassage,
} from "@/domain/passages/passage.ts";
import { lockAccountForWrite } from "@/server/infrastructure/db/account-write-lock.ts";
import {
  inTransaction,
  type Transaction,
} from "@/server/infrastructure/db/client.ts";
import { TASK_COLUMNS } from "@/server/infrastructure/db/grimoire-today.ts";
import { lockPassageGrimoires } from "@/server/infrastructure/db/grimoire-write-lock.ts";
import {
  passageChangeOpenTo,
  passageOpenTo,
  taskOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { passageChanges } from "@/server/infrastructure/db/tables/passage-changes.ts";
import { passages, tasks } from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { findPassageNameConflict } from "@/server/reads/passages/passage-name-store.ts";
import {
  readPassage,
  toPassage,
} from "@/server/reads/passages/passage-reads.ts";
import { recordEvents } from "@/server/writes/experience/experience-store.ts";
import { convertTasks } from "./convert-tasks.ts";
import { moveItemHistory, reserveTaskNumbers } from "./passage-moves.ts";
import { arrivingPassagePlacement } from "./passage-pin-store.ts";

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
    return (items ?? []).map(({ text }, position) => {
      let taskNumber: number | undefined;
      if (type === "task") {
        taskNumber = nextTaskNumber;
        nextTaskNumber += 1;
      }
      return { questId, listId, position, text, taskNumber };
    });
  });
  if (rows.length > 0) {
    await tx.insert(tasks).values(rows);
  }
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
): Promise<Passage | PassageNameConflict | undefined>;
function savePassage(
  user: UserId,
  questId: GrimoireId,
  settings: NamedPassageSettings,
  edit: PassageEdit,
): Promise<Passage | PassageNameConflict | undefined>;
async function savePassage(
  user: UserId,
  questId: GrimoireId,
  { wordGoal, ...settings }: NamedPassageSettings,
  { listId, destination = questId }: PassageEdit = {},
): Promise<Passage | PassageNameConflict | undefined> {
  const saved = await withAppErrors("saveList", () =>
    inTransaction(
      async (tx): Promise<Passage | PassageNameConflict | undefined> => {
        if ((await lockAccountForWrite(tx, user)) === "missing") {
          return undefined;
        }
        const isChangingGrimoire = destination !== questId;
        const locked = await lockPassageGrimoires(tx, user, [
          questId,
          destination,
        ]);
        if (isChangingGrimoire) {
          if (
            listId === undefined ||
            settings.type === "essay" ||
            locked.length !== 2 ||
            !locked.some(
              ({ id, status }) => id === destination && status === "active",
            )
          ) {
            return undefined;
          }
        } else if (locked.length === 0) {
          return undefined;
        }
        let current: Passage | undefined;
        if (listId !== undefined) {
          current = await readPassage(tx, user, questId, listId);
          if (current === undefined) {
            return undefined;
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
              return undefined;
            }
            const [renamed] = await tx
              .update(passages)
              .set({ name: settings.name, essayWordGoal: wordGoal })
              .where(eq(passages.id, id))
              .returning();
            if (renamed === undefined) {
              return undefined;
            }
            return toPassage(renamed);
          }
          // Only passages that contain tasks can change kind.
          const from = LIST_PASSAGE_KIND.safeParse(current.type).data;
          if (from === undefined) {
            return undefined;
          }
          const items = await tx
            .select(TASK_COLUMNS)
            .from(tasks)
            .where(and(eq(tasks.listId, id), taskOpenTo(user)))
            .orderBy(asc(tasks.position), asc(tasks.id))
            .for("update");
          // Items that become tasks in another quest convert once they're
          // there, so they take that quest's task numbers.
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
            let first: number | undefined;
            if (
              settings.type === "task" &&
              !shouldConvertAfterMove &&
              items.length > 0
            ) {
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
                await tx
                  .update(tasks)
                  .set({
                    questId: destination,
                    taskNumber,
                    movedAt: sql`now()`,
                  })
                  .where(and(eq(tasks.id, item.id), taskOpenTo(user)));
              }),
            );
            if (shouldConvertAfterMove) {
              await convertTasks(tx, { user, questId: destination }, items, {
                from,
                to: "task",
              });
            }
          }
          if (current.type !== settings.type || isChangingGrimoire) {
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
          if (isChangingGrimoire) {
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
          if (updated === undefined) {
            return undefined;
          }
          return toPassage(updated);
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
      },
    ),
  );
  if (typeof saved === "object" && "id" in saved) {
    expireReads({ accounts: [user], quests: [questId, destination] });
  }
  return saved;
}

export { savePassage, seedPassages };
