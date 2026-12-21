import { and, inArray, sql } from "drizzle-orm";
import type { Transaction } from "@/server/infrastructure/db/client.ts";
import { GRIMOIRE_TODAY } from "@/server/infrastructure/db/grimoire-today.ts";
import { taskOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { tasks } from "@/server/infrastructure/db/tables/passages.ts";
import { takeBackEvents } from "@/server/writes/experience/experience-store.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import {
  type ListPassageKind,
  taskText,
} from "@/shared/domain/passages/passage.ts";
import { reserveTaskNumbers } from "./passage-moves.ts";

interface TaskToConvert {
  readonly id: string;
  readonly text: string;
  readonly taskNumber: number | null;
  readonly checkedOff: boolean;
}

// Convert tasks when their passage changes kind or they move to another kind.
// A task leaving Tasks loses its task number and check-off credit. A task
// entering Tasks gets a new number. A task entering a Dates passage gets the
// current grimoire day. Refuse the change if any text exceeds the new limit.
async function convertTasks(
  tx: Transaction,
  { user, questId }: { readonly user: UserId; readonly questId: GrimoireId },
  rows: readonly TaskToConvert[],
  {
    from,
    to,
  }: { readonly from: ListPassageKind; readonly to: ListPassageKind },
): Promise<"saved" | "invalid-text"> {
  if (from === to || rows.length === 0) {
    return "saved";
  }
  if (rows.some(({ text }) => !taskText(to).safeParse(text).success)) {
    return "invalid-text";
  }
  const checkedOff = rows.flatMap(({ checkedOff: done, taskNumber }) => {
    if (done && taskNumber !== null) {
      return [String(taskNumber)];
    }
    return [];
  });
  await takeBackEvents(tx, "checking-off", questId, checkedOff);
  const ids = rows.map(({ id }) => id);
  const target = and(inArray(tasks.id, ids), taskOpenTo(user));
  if (to !== "task") {
    let day: typeof GRIMOIRE_TODAY | null = null;
    if (to === "date") {
      day = GRIMOIRE_TODAY;
    }
    await tx
      .update(tasks)
      .set({
        taskNumber: null,
        checkedOff: false,
        checkedOffOn: null,
        recurring: false,
        day,
      })
      .where(target);
    return "saved";
  }
  const first = await reserveTaskNumbers(tx, questId, rows.length);
  const numbers = sql.join(
    ids.map(
      (id, index) => sql`when ${id}::uuid then ${first + index}::integer`,
    ),
    sql` `,
  );
  await tx
    .update(tasks)
    .set({
      taskNumber: sql`case ${tasks.id} ${numbers} end`,
      checkedOff: false,
      checkedOffOn: null,
      recurring: false,
      day: null,
    })
    .where(target);
  return "saved";
}

export { convertTasks };
