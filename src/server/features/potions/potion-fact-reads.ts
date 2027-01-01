import { and, eq, gte, lte, type SQL, sql } from "drizzle-orm";
import type { Healing } from "@/domain/features/health/health.ts";
import { POTION_KIND, type PotionCounts } from "@/domain/features/potions/potions.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import { eventOwnedBy, type UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { potions } from "@/server/shared/db/tables/potions.ts";

const BOUGHT_FIELDS = {
  kind: sql<string>`${potions.kind}`.mapWith((kind: string) => POTION_KIND.safeParse(kind).data),
  spent: sql<number>`sum(${potions.price})::int`,
  held: sql<number>`(count(*) filter (where ${potions.usedAt} is null))::int`,
} as const;

type BoughtRow = Row<typeof BOUGHT_FIELDS>;

function boughtPotionsColumn(user: UserRef): SQL<readonly BoughtRow[]> {
  return readRows(BOUGHT_FIELDS, (select) =>
    select.from(potions).where(eq(potions.ownerId, user)).groupBy(potions.kind),
  );
}

function potionsBought(rows: readonly BoughtRow[]): {
  readonly goldSpent: number;
  readonly potions: PotionCounts;
} {
  const held = { healing: 0, resurrection: 0 };
  let goldSpent = 0;
  for (const { kind, spent, held: count } of rows) {
    goldSpent += spent;
    if (kind !== undefined) {
      held[kind] = count;
    }
  }
  return { goldSpent, potions: held };
}

const RESTORED_FIELDS = {
  at: sql`${potions.usedAt}`.mapWith(potions.boughtAt),
  amount: potions.restored,
} as const;

/** What potions restored to the user, whoever used them. */
function potionHealingColumn(user: UserRef): SQL<readonly Healing[]> {
  return readRows(RESTORED_FIELDS, (select) =>
    select
      .from(potions)
      .where(
        and(
          eq(potions.usedOn, user),
          gte(potions.usedAt, ME.only.since),
          lte(potions.usedAt, ME.only.now),
        ),
      )
      .orderBy(potions.usedAt, potions.id),
  );
}

function goldFoundColumn(user: UserRef): SQL<number> {
  return sql`(
    select coalesce(sum(${events.gold}), 0) from ${events} where ${eventOwnedBy(user)}
  )`.mapWith(Number);
}

export { boughtPotionsColumn, goldFoundColumn, potionHealingColumn, potionsBought };
