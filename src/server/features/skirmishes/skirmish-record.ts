import { eq, type SQL, sql } from "drizzle-orm";
import { POTION_KIND } from "@/domain/features/potions/potions.ts";
import type {
  SkirmishCode,
  SkirmishFacts,
  SkirmishId,
  SkirmishResult,
  SkirmishState,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { isPresent, skirmishState } from "@/rules/features/skirmishes/skirmish-state.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import {
  type FighterRow,
  fightersColumn,
  hitsColumn,
  hitsOf,
  type PersonsHit,
  SKIRMISH_FIELDS,
  skirmishFacts,
  wordHitsColumn,
} from "@/server/features/skirmishes/skirmish-fact-reads.ts";
import type { Database } from "@/server/shared/db/client.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { potions } from "@/server/shared/db/tables/potions.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";
import { users } from "@/server/shared/db/tables/users.ts";

/** Everything that happened in one skirmish, with the people it happened to. */
interface SkirmishRecord {
  readonly id: SkirmishId;
  readonly code: SkirmishCode;
  readonly hostId: UserId | null;
  readonly isOpen: boolean;
  readonly isSaved: boolean;
  readonly now: Date;
  readonly facts: SkirmishFacts<PersonsHit>;
  readonly state: SkirmishState<PersonsHit>;
  readonly fighters: readonly FighterRow[];
  /** What everyone who fought is called on the site. Some older accounts have no name. */
  readonly names: readonly PersonsName[];
  readonly potions: readonly UsedPotion[];
}

const NAME_FIELDS = { userId: users.id, name: users.name } as const;

type PersonsName = Row<typeof NAME_FIELDS>;

const NAMES_COLUMN: SQL<readonly PersonsName[]> = readRows(NAME_FIELDS, (select) =>
  select
    .from(skirmishFighters)
    .innerJoin(users, eq(users.id, skirmishFighters.userId))
    .where(eq(skirmishFighters.skirmishId, skirmishes.id)),
);

const POTION_FIELDS = {
  at: sql`${potions.usedAt}`.mapWith(potions.boughtAt),
  kind: sql<string>`${potions.kind}`.mapWith((kind: string) => POTION_KIND.safeParse(kind).data),
  by: potions.ownerId,
  on: potions.usedOn,
  restored: potions.restored,
} as const;

type UsedPotion = Row<typeof POTION_FIELDS>;

const POTIONS_COLUMN: SQL<readonly UsedPotion[]> = readRows(POTION_FIELDS, (select) =>
  select
    .from(potions)
    .where(eq(potions.skirmishId, skirmishes.id))
    .orderBy(potions.usedAt, potions.id),
);

type WhichSkirmish = { readonly code: SkirmishCode } | { readonly id: SkirmishId };

function isSkirmish(which: WhichSkirmish): SQL {
  return "code" in which ? eq(skirmishes.code, which.code) : eq(skirmishes.id, which.id);
}

/**
 * A correspondence fight is lost when its only fighter has no health left,
 * which their own activity decides.
 */
async function readDefeat(
  db: Pick<Database, "with">,
  facts: SkirmishFacts<PersonsHit>,
  fighters: readonly FighterRow[],
  now: Date,
): Promise<SkirmishResult | undefined> {
  const present = fighters.filter((stay) => isPresent([stay], now));
  const [fighter] = present;
  if (
    facts.timer !== undefined ||
    fighter === undefined ||
    present.length > 1 ||
    skirmishState(facts, now).result !== undefined
  ) {
    return undefined;
  }
  const { results } = await replayFrom(db, fighter.userId, {
    clock: sql`statement_timestamp()`,
  });
  const result = results.get(fighter.id);
  return result?.outcome === "defeated"
    ? { outcome: result.outcome, endedAt: result.endedAt }
    : undefined;
}

/**
 * Reads the hits as they stand now, because every fighter adds to them. Someone
 * who knows that the fight isn't lost can skip the replay that finds out.
 */
async function readSkirmishRecord(
  db: Pick<Database, "select" | "with">,
  which: WhichSkirmish,
  { canBeLost = true }: { readonly canBeLost?: boolean } = {},
): Promise<SkirmishRecord | undefined> {
  const [row] = await db
    .select({
      ...SKIRMISH_FIELDS,
      hostId: skirmishes.hostId,
      isOpen: skirmishes.isOpen,
      now: sql`statement_timestamp()`.mapWith(skirmishes.startedAt),
      hits: hitsColumn(),
      wordHits: wordHitsColumn(),
      fighters: fightersColumn(),
      names: NAMES_COLUMN,
      potions: POTIONS_COLUMN,
    })
    .from(skirmishes)
    .where(isSkirmish(which));
  if (row?.monster === undefined) {
    return undefined;
  }
  const { id, code, hostId, isOpen, now, fighters } = row;
  const stored = skirmishFacts(row, row.monster, hitsOf(row.monster, row));
  const defeat = canBeLost ? await readDefeat(db, stored, fighters, now) : undefined;
  const result = stored.result ?? defeat;
  const facts = { ...stored, result };
  return {
    id,
    code,
    hostId,
    isOpen,
    isSaved: row.endedAt !== null,
    now,
    facts,
    state: skirmishState(facts, now),
    fighters,
    names: row.names,
    potions: row.potions,
  };
}

export type { SkirmishRecord, WhichSkirmish };
export { isSkirmish, readSkirmishRecord };
