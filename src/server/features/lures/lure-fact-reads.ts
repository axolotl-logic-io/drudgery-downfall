import { eq, type SQL, sql } from "drizzle-orm";
import { MONSTER_ID, type MonsterId } from "@/domain/features/fights/monsters.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { lures } from "@/server/shared/db/tables/lures.ts";

const LURE_FIELDS = {
  monster: sql<string>`${lures.monster}`.mapWith((id: string) => MONSTER_ID.safeParse(id).data),
  price: lures.price,
} as const;

type LureRow = Row<typeof LURE_FIELDS>;

function boughtLuresColumn(user: UserRef): SQL<readonly LureRow[]> {
  return readRows(LURE_FIELDS, (select) =>
    select.from(lures).where(eq(lures.ownerId, user)).orderBy(lures.boughtAt, lures.monster),
  );
}

function luresBought(rows: readonly LureRow[]): {
  readonly goldSpent: number;
  readonly lures: readonly MonsterId[];
} {
  return {
    goldSpent: rows.reduce((sum, { price }) => sum + price, 0),
    lures: rows.flatMap(({ monster }) => (monster === undefined ? [] : [monster])),
  };
}

export { boughtLuresColumn, luresBought };
