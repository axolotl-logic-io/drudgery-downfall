import {
  and,
  eq,
  exists,
  gte,
  isNotNull,
  isNull,
  lte,
  notInArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { ONCE_REPEATABLE_ONLY } from "@/data/features/fights/monsters.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import {
  type JoinedSkirmish,
  type SkirmishFacts,
  type SkirmishHit,
  STAY_RESULT,
  type StayResult,
} from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { checkOffDamage, monsterById, wordDamage } from "@/rules/features/fights/monsters.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import {
  skirmishes,
  skirmishFighters,
  skirmishWords,
} from "@/server/shared/db/tables/skirmishes.ts";

const HIT_FIELDS = {
  at: events.recordedAt,
  userId: events.userId,
} as const;

type HitRow = Row<typeof HIT_FIELDS>;

/** Some older check-offs belong to a fight whose monster they couldn't hurt at the time. */
const COULD_HIT = or(
  notInArray(skirmishes.monster, [...ONCE_REPEATABLE_ONLY.monsters]),
  isNotNull(events.checkOffCadence),
  gte(events.recordedAt, ONCE_REPEATABLE_ONLY.until),
);

function hitsColumn(which?: SQL): SQL<readonly HitRow[]> {
  return readRows(HIT_FIELDS, (select) =>
    select
      .from(events)
      .where(and(eq(events.skirmishId, skirmishes.id), COULD_HIT, which))
      .orderBy(events.recordedAt, events.id),
  );
}

const WORD_HIT_FIELDS = {
  at: skirmishWords.at,
  words: skirmishWords.words,
  userId: skirmishWords.userId,
} as const;

type WordHitRow = Row<typeof WORD_HIT_FIELDS>;

function wordHitsColumn(which?: SQL): SQL<readonly WordHitRow[]> {
  return readRows(WORD_HIT_FIELDS, (select) =>
    select
      .from(skirmishWords)
      .where(and(eq(skirmishWords.skirmishId, skirmishes.id), which))
      .orderBy(skirmishWords.at, skirmishWords.id),
  );
}

interface HitRows {
  readonly hits: readonly HitRow[];
  readonly wordHits: readonly WordHitRow[];
}

interface PersonsHit extends SkirmishHit {
  readonly userId: UserId;
}

/** The finished tasks and new words that hurt the monster. */
function hitsOf(monster: Monster, { hits, wordHits }: HitRows): readonly PersonsHit[] {
  return [
    ...hits.map(({ at, userId }) => ({ at, userId, damage: checkOffDamage(monster) })),
    ...wordHits.map(({ at, userId, words }) => ({
      at,
      userId,
      damage: wordDamage(monster, words),
    })),
  ]
    .filter(({ damage }) => damage > 0)
    .toSorted((a, b) => a.at.getTime() - b.at.getTime());
}

function savedResult(value: unknown): StayResult | null {
  return STAY_RESULT.safeParse(value).data ?? null;
}

const FIGHTER_FIELDS = {
  id: skirmishFighters.id,
  userId: skirmishFighters.userId,
  joinedAt: skirmishFighters.joinedAt,
  leftAt: skirmishFighters.leftAt,
  isRemoved: skirmishFighters.isRemoved,
  result: sql`${skirmishFighters.result}`.mapWith(savedResult),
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
  monster: sql<string>`${skirmishes.monster}`.mapWith(monsterById),
  workMinutes: skirmishes.workMinutes,
  breakMinutes: skirmishes.breakMinutes,
  startedAt: skirmishes.startedAt,
  endedAt: skirmishes.endedAt,
  outcome: skirmishes.outcome,
} as const;

type SkirmishRow = Row<typeof SKIRMISH_FIELDS>;

function skirmishFacts<Hit extends SkirmishHit>(
  { workMinutes, breakMinutes, startedAt, endedAt, outcome }: SkirmishRow,
  monster: Monster,
  hits: readonly Hit[],
): SkirmishFacts<Hit> {
  return {
    monster,
    timer:
      workMinutes === null || breakMinutes === null ? undefined : { workMinutes, breakMinutes },
    startedAt,
    hits,
    result: endedAt === null || outcome === null ? undefined : { endedAt, outcome },
  };
}

interface JoinedRow extends SkirmishRow, HitRows {
  readonly fighters: readonly FighterRow[];
}

/** The skirmishes that the user joined. The user's own hits are enough once one ends. */
function skirmishesColumn(user: UserRef): SQL<readonly JoinedRow[]> {
  const isMine = eq(skirmishFighters.userId, user);
  const isGoing = isNull(skirmishes.endedAt);
  const hits = hitsColumn(or(isGoing, eq(events.userId, user)));
  const wordHits = wordHitsColumn(or(isGoing, eq(skirmishWords.userId, user)));
  const fighters = fightersColumn(or(isGoing, isMine));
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
  return readRows({ ...SKIRMISH_FIELDS, hits, wordHits, fighters }, (select) =>
    select.from(skirmishes).where(exists(stay)).orderBy(sql`(${latestStay})`),
  );
}

/** A replay can look back to a time before someone left, or before a fight ended. */
function stayAt<Row extends Pick<FighterRow, "leftAt" | "result">>(row: Row, now: Date): Row {
  const { leftAt, result } = row;
  return {
    ...row,
    leftAt: leftAt !== null && leftAt > now ? null : leftAt,
    result: result !== null && result.endedAt > now ? null : result,
  };
}

function joinedSkirmishes(
  rows: readonly JoinedRow[],
  user: UserId,
  now: Date,
): readonly JoinedSkirmish[] {
  return rows.flatMap(({ monster, hits, wordHits, fighters, ...row }) => {
    if (monster === undefined) {
      return [];
    }
    const stays = fighters
      .filter(({ userId, joinedAt }) => userId === user && joinedAt <= now)
      .map((stay) => stayAt(stay, now));
    const all = hitsOf(monster, { hits, wordHits });
    return [
      {
        ...skirmishFacts(
          { ...row, monster },
          monster,
          all.map(({ at, damage, userId }) => ({ at, damage, isOwn: userId === user })),
        ),
        id: row.id,
        code: row.code,
        stays,
        companions: fighters.filter(({ userId }) => userId !== user),
        isRemoved: stays.some(({ isRemoved }) => isRemoved),
      },
    ];
  });
}

export type { FighterRow, PersonsHit };
export {
  fightersColumn,
  hitsColumn,
  hitsOf,
  joinedSkirmishes,
  SKIRMISH_FIELDS,
  skirmishesColumn,
  skirmishFacts,
  wordHitsColumn,
};
