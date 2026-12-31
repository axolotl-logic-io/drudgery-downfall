import { and, eq, gte, lte, type SQL, sql } from "drizzle-orm";
import { type Fight, SAVED_RESULT, type SavedResult } from "@/domain/features/fights/fight.ts";
import { monsterById } from "@/rules/features/fights/monsters.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";

function savedResult(value: unknown): SavedResult | null {
  return SAVED_RESULT.safeParse(value).data ?? null;
}

const FIGHT_FIELDS = {
  id: fightRecords.id,
  monster: sql`${fightRecords.monster}`.mapWith(monsterById),
  startedAt: fightRecords.startedAt,
  fledAt: fightRecords.fledAt,
  closedAt: fightRecords.closedAt,
  result: sql`${fightRecords.result}`.mapWith(savedResult),
} as const;

type FightRow = Row<typeof FIGHT_FIELDS>;

function fightsColumn(user: UserRef): SQL<readonly FightRow[]> {
  return readRows(FIGHT_FIELDS, (select) =>
    select
      .from(fightRecords)
      .where(
        and(
          eq(fightRecords.userId, user),
          gte(fightRecords.startedAt, ME.only.since),
          lte(fightRecords.startedAt, ME.only.now),
        ),
      )
      .orderBy(fightRecords.startedAt, fightRecords.id),
  );
}

function fightsOf(rows: readonly FightRow[], now: Date): readonly Fight[] {
  return rows.flatMap(({ monster, fledAt, result, ...fight }) =>
    monster === undefined
      ? []
      : [
          {
            ...fight,
            monster,
            fledAt: fledAt !== null && fledAt > now ? null : fledAt,
            result: result !== null && result.endedAt > now ? null : result,
          },
        ],
  );
}

export { FIGHT_FIELDS, fightsColumn, fightsOf };
