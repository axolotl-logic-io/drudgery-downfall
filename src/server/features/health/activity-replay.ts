import { inArray, type SQL, sql, type WithSubquery } from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import type { ActivityReplay } from "@/domain/features/health/health.ts";
import type { FighterId, StayResult } from "@/domain/features/skirmishes/skirmish.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { replayActivity } from "@/rules/features/health/health.ts";
import {
  ACTIVE_ESSAYS_COLUMN,
  accountFactsOf,
  checkOffsColumn,
  OPEN_COLUMN,
} from "@/server/features/health/account-fact-reads.ts";
import { accountParts, ME, type ReplayMoment } from "@/server/features/health/account-parts.ts";
import { eventFactsOf, eventsColumn } from "@/server/features/health/event-fact-reads.ts";
import {
  CHECK_OFF_DAY_PARTS,
  tasksColumn,
  watchedTasksOf,
} from "@/server/features/health/task-fact-reads.ts";
import { WORD_GAIN_PARTS, wordsColumn } from "@/server/features/health/word-fact-reads.ts";
import { boughtLuresColumn, luresBought } from "@/server/features/lures/lure-fact-reads.ts";
import {
  boughtPotionsColumn,
  goldFoundColumn,
  potionHealingColumn,
  potionsBought,
} from "@/server/features/potions/potion-fact-reads.ts";
import {
  joinedSkirmishes,
  skirmishesColumn,
} from "@/server/features/skirmishes/skirmish-fact-reads.ts";
import type { Database } from "@/server/shared/db/client.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readObject } from "@/server/shared/db/read-rows.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { MS_PER_SECOND } from "@/shared/constants/time.ts";
import { addDays, localDate, startOfDate } from "@/shared/local-date.ts";

interface ReplayRead extends ActivityReplay {
  readonly now: Date;
  /** Finished stays in correspondence fights whose result isn't stored yet. */
  readonly unsavedResults: readonly { readonly id: FighterId; readonly result: StayResult }[];
  readonly goalIds: readonly GoalId[];
  readonly secondsLeft: number;
}

function factFields(user: UserRef) {
  return {
    account: readObject(ME.columns),
    checkOffs: checkOffsColumn(user),
    open: OPEN_COLUMN,
    activeEssays: ACTIVE_ESSAYS_COLUMN,
    skirmishes: skirmishesColumn(user),
    goldFound: goldFoundColumn(user),
    bought: boughtPotionsColumn(user),
    lures: boughtLuresColumn(user),
    restored: potionHealingColumn(user),
    events: eventsColumn(user),
    tasks: tasksColumn(user),
    words: wordsColumn(user),
  } as const;
}

type Facts = Row<ReturnType<typeof factFields>>;

function factParts(user: UserRef, moment: ReplayMoment): readonly WithSubquery[] {
  return [...accountParts(user, moment), ...CHECK_OFF_DAY_PARTS, ...WORD_GAIN_PARTS];
}

function replayOf(user: UserId, row: Facts): ReplayRead {
  const account = accountFactsOf(row.account, row.open, row.activeEssays);
  const { now, open } = account;
  const skirmishes = joinedSkirmishes(row.skirmishes, user, now);
  const { goalIds, healing, ...recorded } = eventFactsOf(row.events, account);
  const midnights = [account.timeZone, ...open.values()].map((zone) =>
    startOfDate(addDays(localDate(now, zone), 1), zone).getTime(),
  );
  const { goldSpent, potions } = potionsBought(row.bought);
  const { goldSpent: lureGold, lures } = luresBought(row.lures);
  const replay = replayActivity(
    {
      ...account,
      ...recorded,
      healing: [...healing, ...row.restored],
      skirmishes,
      tasks: watchedTasksOf(row.tasks),
      words: row.words,
    },
    {
      checkOffs: row.checkOffs,
      goldFound: row.goldFound,
      goldSpent: goldSpent + lureGold,
      potions,
      lures,
    },
  );
  const { skirmish } = replay.activity;
  const attack = skirmish?.isFighting === true ? skirmish.nextAttackAt?.getTime() : undefined;
  const millisecondsLeft = Math.min(attack ?? Infinity, ...midnights) - now.getTime();
  return {
    ...replay,
    now,
    unsavedResults: skirmishes.flatMap(({ stays }) =>
      stays.flatMap(({ id, result: saved }) => {
        const result = replay.results.get(id);
        return saved === null && result !== undefined ? [{ id, result }] : [];
      }),
    ),
    goalIds: [...new Set([...open.keys(), ...goalIds])],
    secondsLeft: Math.max(1, Math.floor(millisecondsLeft / MS_PER_SECOND)),
  };
}

async function replayFrom(
  db: Pick<Database, "with">,
  user: UserId,
  moment: ReplayMoment,
): Promise<ReplayRead> {
  const [row] = await db
    .with(...factParts(user, moment))
    .select(factFields(user))
    .from(ME.table);
  if (row === undefined) {
    throw new Error("The activity's facts came back empty");
  }
  return replayOf(user, row);
}

const person = alias(users, "person");

function factsColumn(user: SQL<UserId>): SQL<Facts> {
  const facts = readObject(factFields(user));
  const query = new QueryBuilder()
    .with(...factParts(user, {}))
    .select({ facts })
    .from(ME.table);
  return sql`(${query})`.mapWith(facts.decoder);
}

/** Replays several people's activity from one statement. */
async function replayEach(
  db: Pick<Database, "select">,
  people: readonly UserId[],
): Promise<ReadonlyMap<UserId, ReplayRead>> {
  const rows = await db
    .select({ user: person.id, facts: factsColumn(sql`${person.id}`) })
    .from(person)
    .where(inArray(person.id, [...people]));
  return new Map(rows.map(({ user, facts }) => [user, replayOf(user, facts)]));
}

export { type ReplayRead, replayEach, replayFrom };
