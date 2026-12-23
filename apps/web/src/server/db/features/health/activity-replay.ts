// Reads the facts for health, experience and fights in one statement, and
// replays them into a user's activity. One statement sees one moment of the
// database, so the facts agree with each other.
// src/server/db/features/fights/fight-writes.ts saves fights.
import { type SQL, sql } from "drizzle-orm";
import type { Fight } from "@/domain/features/fights/fight.ts";
import type { ActivityReplay } from "@/domain/features/health/health.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  FIGHT_ROWS,
  fightsColumn,
  fightsOf,
} from "@/server/db/features/fights/fight-reads.ts";
import {
  ACCOUNT_ROW,
  accountColumns,
  accountFactsOf,
  accountParts,
  type ReplayMoment,
} from "@/server/db/features/health/account-fact-reads.ts";
import {
  EVENT_ROWS,
  eventFactsOf,
  eventsColumn,
} from "@/server/db/features/health/event-fact-reads.ts";
import {
  CHECK_OFF_DAY_PARTS,
  TASK_ROWS,
  tasksColumn,
  watchedTasksOf,
} from "@/server/db/features/health/task-fact-reads.ts";
import {
  WORD_GAIN_PARTS,
  WORD_ROWS,
  wordsColumn,
} from "@/server/db/features/health/word-fact-reads.ts";
import type { Database } from "@/server/db/shared/client.ts";
import { replayActivity } from "@/shared/rules/health/health.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";

const MILLISECONDS_PER_SECOND = 1000;
const COMMA: SQL = sql`, `;

// A replay, the instant it goes to, whether the account exists, the fight
// holding the user's one open slot, the quests the replay read, and how long
// until a day ends in one of their time zones.
interface ReplayRead extends ActivityReplay {
  readonly now: Date;
  readonly found: boolean;
  readonly openFight: Fight | undefined;
  readonly questIds: readonly GrimoireId[];
  readonly secondsLeft: number;
}

// The statement that reads the facts, with more columns beside them, each
// named, which may read its open_quest part.
function replayQuery(
  user: UserId,
  moment: ReplayMoment = {},
  more: readonly SQL[] = [],
): SQL {
  const columns = [
    accountColumns(user),
    sql`${fightsColumn(user)} as fights`,
    sql`${eventsColumn(user)} as events`,
    sql`${tasksColumn(user)} as tasks`,
    sql`${wordsColumn(user)} as words`,
    ...more,
  ];
  return sql`with ${accountParts(user, moment)}, ${CHECK_OFF_DAY_PARTS}, ${WORD_GAIN_PARTS}
    select ${sql.join(columns, COMMA)}`;
}

const REPLAY_ROW = ACCOUNT_ROW.extend({
  fights: FIGHT_ROWS,
  events: EVENT_ROWS,
  tasks: TASK_ROWS,
  words: WORD_ROWS,
});

// The activity in the one row that replayQuery answers.
function replayOf(row: unknown): ReplayRead {
  const { fights: fightRows, words, ...rows } = REPLAY_ROW.parse(row);
  const account = accountFactsOf(rows);
  const { now, found, open } = account;
  const fights = fightsOf(fightRows, now);
  const { questIds, ...recorded } = eventFactsOf(rows.events, account);
  const tasks = watchedTasksOf(rows.tasks);
  const midnights = [account.timeZone, ...open.values()].map((zone) =>
    startOfDate(addDays(localDate(now, zone), 1), zone).getTime(),
  );
  const millisecondsLeft = Math.min(...midnights) - now.getTime();
  return {
    ...replayActivity(
      { ...account, ...recorded, fights, tasks, words },
      account.counts,
    ),
    now,
    found,
    openFight: fights.find(({ closedAt }) => closedAt === null),
    questIds: [...new Set([...open.keys(), ...questIds])],
    secondsLeft: Math.max(
      1,
      Math.floor(millisecondsLeft / MILLISECONDS_PER_SECOND),
    ),
  };
}

// The user's activity at a moment, on the caller's connection.
async function replayFrom(
  db: Pick<Database, "execute">,
  user: UserId,
  moment: ReplayMoment,
): Promise<ReplayRead> {
  const { rows } = await db.execute(replayQuery(user, moment));
  return replayOf(rows[0]);
}

export { type ReplayRead, replayFrom, replayOf, replayQuery };
