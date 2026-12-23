// Reads the facts for health, experience and fights in one statement, and
// replays them into a user's activity. One statement sees one moment of the
// database, so the facts agree with each other.
// src/server/features/fights/fight-writes.ts saves fights.
import { type SQL, sql } from "drizzle-orm";
import type { Fight } from "@/domain/features/fights/fight.ts";
import type { ActivityReplay } from "@/domain/features/health/health.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { replayActivity } from "@/rules/features/health/health.ts";
import {
  fightsColumn,
  fightsOf,
} from "@/server/features/fights/fight-reads.ts";
import {
  ACCOUNT_FIELDS,
  accountFactsOf,
  accountParts,
  countsColumn,
  OPEN_COLUMN,
  type ReplayMoment,
} from "@/server/features/health/account-fact-reads.ts";
import {
  eventFactsOf,
  eventsColumn,
} from "@/server/features/health/event-fact-reads.ts";
import {
  CHECK_OFF_DAY_PARTS,
  tasksColumn,
  watchedTasksOf,
} from "@/server/features/health/task-fact-reads.ts";
import {
  WORD_GAIN_PARTS,
  wordsColumn,
} from "@/server/features/health/word-fact-reads.ts";
import type { Database } from "@/server/shared/db/client.ts";
import { readObject, readStatement } from "@/server/shared/db/read-rows.ts";
import { addDays, localDate, startOfDate } from "@/util/shared/local-date.ts";

const MILLISECONDS_PER_SECOND = 1000;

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

// The user's activity at a moment, on the caller's connection, with one more
// column beside its facts, which may read the statement's open_quest part.
async function replayWith<T>(
  db: Pick<Database, "execute">,
  user: UserId,
  moment: ReplayMoment,
  more: SQL<T>,
): Promise<{ readonly replay: ReplayRead; readonly more: T }> {
  const [row] = await readStatement(
    db,
    {
      account: readObject(ACCOUNT_FIELDS),
      counts: countsColumn(user),
      open: OPEN_COLUMN,
      fights: fightsColumn(user),
      events: eventsColumn(user),
      tasks: tasksColumn(user),
      words: wordsColumn(user),
      more,
    },
    (columns) => sql`
      with ${accountParts(user, moment)}, ${CHECK_OFF_DAY_PARTS}, ${WORD_GAIN_PARTS}
      select ${columns} from me`,
  );
  if (row === undefined) {
    throw new Error("The activity's facts came back empty");
  }
  const account = accountFactsOf(row.account, row.counts, row.open);
  const { now, found, open } = account;
  const fights = fightsOf(row.fights, now);
  const { questIds, ...recorded } = eventFactsOf(row.events, account);
  const midnights = [account.timeZone, ...open.values()].map((zone) =>
    startOfDate(addDays(localDate(now, zone), 1), zone).getTime(),
  );
  const millisecondsLeft = Math.min(...midnights) - now.getTime();
  const replay = {
    ...replayActivity(
      {
        ...account,
        ...recorded,
        fights,
        tasks: watchedTasksOf(row.tasks),
        words: row.words,
      },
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
  return { replay, more: row.more };
}

// The user's activity alone.
async function replayFrom(
  db: Pick<Database, "execute">,
  user: UserId,
  moment: ReplayMoment,
): Promise<ReplayRead> {
  const { replay } = await replayWith(db, user, moment, sql`null`);
  return replay;
}

export { type ReplayRead, replayFrom, replayWith };
