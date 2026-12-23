// Reads the fights a user's activity replays.

import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { FIGHT_ID, type Fight } from "@/domain/features/fights/fight.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { monsterById } from "@/rules/features/fights/monsters.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";

// The user's fights since their health began, oldest first.
function fightsColumn(user: UserId): SQL {
  return jsonRows(sql`(
    select ${fightRecords.id}, ${fightRecords.monster},
           ${fightRecords.startedAt} as "startedAt",
           ${fightRecords.fledAt} as "fledAt",
           ${fightRecords.closedAt} as "closedAt"
    from ${fightRecords}
    where ${fightRecords.userId} = ${user} and ${fightRecords.deadline} is null
      and ${fightRecords.startedAt} >= (select since from me)
      and ${fightRecords.startedAt} <= (select now from me)
    order by ${fightRecords.startedAt}, ${fightRecords.id}
  )`);
}

const FIGHT_ROWS = z.array(
  z.object({
    id: FIGHT_ID,
    monster: z.string(),
    startedAt: JSON_INSTANT,
    fledAt: JSON_INSTANT.nullable(),
    closedAt: JSON_INSTANT.nullable(),
  }),
);

function fightsOf(
  rows: z.infer<typeof FIGHT_ROWS>,
  now: Date,
): readonly Fight[] {
  return rows.flatMap((row) => {
    const monster = monsterById(row.monster);
    if (monster === undefined) {
      return [];
    }
    let { fledAt } = row;
    if (fledAt !== null && fledAt > now) {
      fledAt = null;
    }
    return [{ ...row, monster, fledAt }];
  });
}

export { FIGHT_ROWS, fightsColumn, fightsOf };
