import { sql } from "drizzle-orm";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { checkOffDamage } from "@/rules/features/fights/monsters.ts";
import { newCheckOff, takenBackCheckOff } from "@/server/features/experience/check-off-parts.ts";
import {
  type InverseOf,
  SAVED_ROW,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { settleSkirmish, skirmishToHit } from "@/server/features/skirmishes/skirmish-hits.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import type { LockedTask } from "@/server/shared/db/grimoire-write-lock.ts";

async function checkOff(
  tx: Transaction,
  user: UserId,
  { task, today, fighters, isInFight }: LockedTask,
  { checkedOff, now }: { readonly checkedOff: boolean; readonly now?: Date | undefined },
): Promise<SavedChange | "missing" | "unchanged"> {
  if (task.taskNumber === null || task.checkedOff === checkedOff) {
    return "unchanged";
  }
  const source = String(task.taskNumber);
  let event = takenBackCheckOff(source);
  let skirmish: SkirmishId | undefined;
  let side: keyof InverseOf<"check"> = "checkOff";
  if (checkedOff) {
    let cadence: LockedTask["task"]["cadence"] | undefined;
    if (task.recurring) {
      ({ cadence } = task);
    }
    if (isInFight) {
      skirmish = await skirmishToHit(tx, user, {
        damageTo: (monster) => checkOffDamage(monster, cadence),
        now,
      });
    }
    event = newCheckOff(user, {
      source,
      cadence,
      skirmish,
      gainedAt: databaseInstant(now),
      recordedAt: databaseInstant(now),
    });
    side = "checkOffAfter";
  } else {
    await saveEndedFights(tx, fighters);
  }
  const saved = await saveTaskChange(tx, user, task, {
    inverse: { kind: "check", before: task },
    parts: sql`
      ${event},
      task as (
        update tasks
        set
          checked_off = ${checkedOff},
          checked_off_on = ${checkedOff ? today : null}::date
        where id = ${task.id} and grimoire_id = (select id from open_grimoire)
        returning jsonb_build_object('after', ${SAVED_ROW}) || coalesce(
          (select jsonb_build_object(${side}::text, saved) from saved_check_off),
          '{}'
        ) as saved
      )
    `,
  });
  if (typeof saved === "string") {
    return saved;
  }
  return { ...saved, affected: await settleSkirmish(tx, skirmish) };
}

export { checkOff };
