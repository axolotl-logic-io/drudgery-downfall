import { and, eq, exists, gte, isNull, lte, or, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { SkirmishMonster } from "@/domain/features/fights/monsters.ts";
import type {
  JoinedSkirmish,
  SkirmishFacts,
  SkirmishHit,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { skirmishMonsterById } from "@/rules/features/fights/monsters.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishes, skirmishFighters } from "@/server/shared/db/tables/skirmishes.ts";

const HIT_FIELDS = {
  at: events.recordedAt,
  cadence: events.checkOffCadence,
  userId: events.userId,
} as const;

type HitRow = Row<typeof HIT_FIELDS>;

function hitsColumn(which?: SQL): SQL<readonly HitRow[]> {
  return readRows(HIT_FIELDS, (select) =>
    select
      .from(events)
      .where(and(eq(events.skirmishId, skirmishes.id), which))
      .orderBy(events.recordedAt, events.id),
  );
}

const FIGHTER_FIELDS = {
  id: skirmishFighters.id,
  userId: skirmishFighters.userId,
  nickname: skirmishFighters.nickname,
  joinedAt: skirmishFighters.joinedAt,
  leftAt: skirmishFighters.leftAt,
  isRemoved: skirmishFighters.isRemoved,
} as const;

type FighterRow = Row<typeof FIGHTER_FIELDS>;

function fightersColumn(which?: SQL): SQL<readonly FighterRow[]> {
  return readRows(FIGHTER_FIELDS, (select) =>
    select
      .from(skirmishFighters)
      .where(and(eq(skirmishFighters.skirmishId, skirmishes.id), which))
      .orderBy(skirmishFighters.joinedAt, skirmishFighters.id),
  );
}

const SKIRMISH_FIELDS = {
  id: skirmishes.id,
  code: skirmishes.code,
  monster: sql`${skirmishes.monster}`.mapWith(skirmishMonsterById),
  workMinutes: skirmishes.workMinutes,
  breakMinutes: skirmishes.breakMinutes,
  startedAt: skirmishes.startedAt,
  endedAt: skirmishes.endedAt,
  outcome: skirmishes.outcome,
} as const;

type SkirmishRow = Row<typeof SKIRMISH_FIELDS>;

function skirmishFacts<Hit extends SkirmishHit>(
  { workMinutes, breakMinutes, startedAt, endedAt, outcome }: SkirmishRow,
  monster: SkirmishMonster,
  hits: readonly Hit[],
): SkirmishFacts<Hit> {
  return {
    monster,
    workMinutes,
    breakMinutes,
    startedAt,
    hits,
    result: endedAt === null || outcome === null ? undefined : { endedAt, outcome },
  };
}

interface JoinedRow extends SkirmishRow {
  readonly hits: readonly HitRow[];
  readonly stays: readonly FighterRow[];
}

/** The skirmishes that the user joined. The user's own hits are enough once one ends. */
function skirmishesColumn(user: UserRef): SQL<readonly JoinedRow[]> {
  const isMine = eq(skirmishFighters.userId, user);
  const hits = hitsColumn(or(isNull(skirmishes.endedAt), eq(events.userId, user)));
  const latestStay = new QueryBuilder()
    .select({ joinedAt: sql`max(${skirmishFighters.joinedAt})` })
    .from(skirmishFighters)
    .where(and(eq(skirmishFighters.skirmishId, skirmishes.id), isMine));
  const stay = new QueryBuilder()
    .select({ id: skirmishFighters.id })
    .from(skirmishFighters)
    .where(
      and(
        eq(skirmishFighters.skirmishId, skirmishes.id),
        isMine,
        gte(skirmishFighters.joinedAt, ME.only.since),
        lte(skirmishFighters.joinedAt, ME.only.now),
      ),
    );
  return readRows({ ...SKIRMISH_FIELDS, hits, stays: fightersColumn(isMine) }, (select) =>
    select.from(skirmishes).where(exists(stay)).orderBy(sql`(${latestStay})`),
  );
}

function joinedSkirmishes(rows: readonly JoinedRow[], user: UserId): readonly JoinedSkirmish[] {
  return rows.flatMap(({ monster, hits, stays, ...row }) =>
    monster === undefined
      ? []
      : [
          {
            ...skirmishFacts(
              { ...row, monster },
              monster,
              hits.map(({ at, cadence, userId }) => ({
                at,
                cadence: cadence ?? undefined,
                isOwn: userId === user,
              })),
            ),
            id: row.id,
            code: row.code,
            stays,
            isRemoved: stays.some(({ isRemoved }) => isRemoved),
          },
        ],
  );
}

export type { FighterRow, HitRow };
export {
  fightersColumn,
  hitsColumn,
  joinedSkirmishes,
  SKIRMISH_FIELDS,
  skirmishesColumn,
  skirmishFacts,
};
