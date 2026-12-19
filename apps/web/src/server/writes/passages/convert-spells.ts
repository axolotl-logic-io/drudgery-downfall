import { and, inArray, sql } from "drizzle-orm";
import type { Transaction } from "@/server/infrastructure/db/client.ts";
import { GRIMOIRE_TODAY } from "@/server/infrastructure/db/grimoire-today.ts";
import { spellOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { spells } from "@/server/infrastructure/db/tables/passages.ts";
import { takeBackEvents } from "@/server/writes/experience/experience-store.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import {
  type SpellHoldingKind,
  spellText,
} from "@/shared/domain/passages/passage.ts";
import { reserveTaskNumbers } from "./passage-moves.ts";

interface SpellToConvert {
  readonly id: string;
  readonly text: string;
  readonly taskNumber: number | null;
  readonly checkedOff: boolean;
}

// Convert spells when their passage changes kind or they move to another kind.
// A spell leaving Tasks loses its task number and check-off credit. A spell
// entering Tasks gets a new number. A spell entering Prophecies gets the
// current grimoire day. Refuse the change if any text exceeds the new limit.
// An activity is more than its text, so a spell can't enter or leave a
// Schedule passage.
async function convertSpells(
  tx: Transaction,
  { user, questId }: { readonly user: UserId; readonly questId: GrimoireId },
  rows: readonly SpellToConvert[],
  {
    from,
    to,
  }: { readonly from: SpellHoldingKind; readonly to: SpellHoldingKind },
): Promise<"saved" | "invalid-text" | "unchanged"> {
  if (from === to || rows.length === 0) {
    return "saved";
  }
  if (from === "schedule" || to === "schedule") {
    return "unchanged";
  }
  if (rows.some(({ text }) => !spellText(to).safeParse(text).success)) {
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
  const target = and(inArray(spells.id, ids), spellOpenTo(user));
  if (to !== "task") {
    let day: typeof GRIMOIRE_TODAY | null = null;
    if (to === "date") {
      day = GRIMOIRE_TODAY;
    }
    await tx
      .update(spells)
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
    .update(spells)
    .set({
      taskNumber: sql`case ${spells.id} ${numbers} end`,
      checkedOff: false,
      checkedOffOn: null,
      recurring: false,
      day: null,
    })
    .where(target);
  return "saved";
}

export { convertSpells };
