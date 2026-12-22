import type { GrimoireId } from "@/domain/ids.ts";
import type { StartingPassage } from "@/domain/passages/passage.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { passages, tasks } from "@/server/db/tables/passages.ts";
import { reserveTaskNumbers } from "./passage-moves.ts";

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

export { seedPassages };
