import { and, inArray, type SQL } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { ListPassageKind } from "@/domain/passages/passage.ts";
import { takeBackCheckOffs } from "@/server/db/features/experience/experience-writes.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { integersById } from "@/server/db/shared/integers-by-id.ts";
import { taskOpenTo } from "@/server/db/shared/owner-scope.ts";
import { tasks } from "@/server/db/tables/passages.ts";
import { reserveTaskNumbers } from "./passage-moves.ts";

interface TaskToConvert {
  readonly id: string;
  readonly text: string;
  readonly taskNumber: number | null;
  readonly checkedOff: boolean;
}

// Convert tasks when their passage changes kind or they move to another kind.
// A task leaving Tasks loses its task number and check-off credit. A task
// entering Tasks gets a new number. Every kind takes the same text, so the
// text stays as it is.
async function convertTasks(
  tx: Transaction,
  { user, questId }: { readonly user: UserId; readonly questId: GrimoireId },
  rows: readonly TaskToConvert[],
  {
    from,
    to,
  }: { readonly from: ListPassageKind; readonly to: ListPassageKind },
): Promise<void> {
  if (from === to || rows.length === 0) {
    return;
  }
  const checkedOff = rows.flatMap(({ checkedOff: done, taskNumber }) => {
    if (done && taskNumber !== null) {
      return [String(taskNumber)];
    }
    return [];
  });
  await takeBackCheckOffs(tx, questId, checkedOff);
  const ids = rows.map(({ id }) => id);
  let numbers: SQL | null = null;
  if (to === "task") {
    const first = await reserveTaskNumbers(tx, questId, rows.length);
    numbers = integersById(
      tasks.id,
      ids.map((id, index) => [id, first + index]),
    );
  }
  await tx
    .update(tasks)
    .set({
      taskNumber: numbers,
      checkedOff: false,
      checkedOffOn: null,
      recurring: false,
    })
    .where(and(inArray(tasks.id, ids), taskOpenTo(user)));
}

export { convertTasks };
