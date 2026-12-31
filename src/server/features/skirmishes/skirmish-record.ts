import { eq, type SQL, sql } from "drizzle-orm";
import { POTION_KIND } from "@/domain/features/potions/potions.ts";
import type {
  SkirmishCode,
  SkirmishFacts,
  SkirmishHit,
  SkirmishId,
  SkirmishState,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { skirmishState } from "@/rules/features/skirmishes/skirmish-state.ts";
import {
  type FighterRow,
  fightersColumn,
  hitsColumn,
  SKIRMISH_FIELDS,
  skirmishFacts,
} from "@/server/features/skirmishes/skirmish-fact-reads.ts";
import type { Database } from "@/server/shared/db/client.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { potions } from "@/server/shared/db/tables/potions.ts";
import { skirmishes } from "@/server/shared/db/tables/skirmishes.ts";

interface PersonsHit extends SkirmishHit {
  readonly userId: UserId;
}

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
  readonly potions: readonly UsedPotion[];
}

const POTION_FIELDS = {
  at: sql`${potions.usedAt}`.mapWith(potions.boughtAt),
  kind: sql`${potions.kind}`.mapWith((kind: string) => POTION_KIND.safeParse(kind).data),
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

/** Reads the hits as they stand now, because every fighter adds to them. */
async function readSkirmishRecord(
  db: Pick<Database, "select">,
  which: WhichSkirmish,
): Promise<SkirmishRecord | undefined> {
  const [row] = await db
    .select({
      ...SKIRMISH_FIELDS,
      hostId: skirmishes.hostId,
      isOpen: skirmishes.isOpen,
      now: sql`statement_timestamp()`.mapWith(skirmishes.startedAt),
      hits: hitsColumn(),
      fighters: fightersColumn(),
      potions: POTIONS_COLUMN,
    })
    .from(skirmishes)
    .where(isSkirmish(which));
  if (row?.monster === undefined) {
    return undefined;
  }
  const { id, code, hostId, isOpen, now, fighters } = row;
  const facts = skirmishFacts(
    row,
    row.monster,
    row.hits.map((hit) => ({ ...hit, cadence: hit.cadence ?? undefined })),
  );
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
    potions: row.potions,
  };
}

export type { SkirmishRecord, WhichSkirmish };
export { isSkirmish, readSkirmishRecord };
