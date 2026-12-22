// Reads the facts for health, experience and fights, and replays them into
// a user's activity. src/server/db/features/fights/fight-writes.ts saves fights.
import type { Fight } from "@/domain/fights/fight.ts";
import type { Activity, ActivityReplay } from "@/domain/health/health.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { readFights } from "@/server/db/features/fights/fight-reads.ts";
import { readAccountFacts } from "@/server/db/features/health/account-fact-reads.ts";
import { readEventFacts } from "@/server/db/features/health/event-fact-reads.ts";
import { readTaskFacts } from "@/server/db/features/health/task-fact-reads.ts";
import { readWordFacts } from "@/server/db/features/health/word-fact-reads.ts";
import { getDb, type Transaction } from "@/server/db/shared/client.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { replayActivity } from "@/shared/rules/health/health.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";

const MILLISECONDS_PER_SECOND = 1000;

// A replay, the fight holding the user's one open slot, the quests the
// replay read, and how long until a day ends in one of their time zones.
interface ReplayRead extends ActivityReplay {
  readonly openFight: Fight | undefined;
  readonly questIds: readonly GrimoireId[];
  readonly secondsLeft: number;
}

// The user's activity at the instant at, or now by the transaction's clock.
async function replayFrom(
  tx: Transaction,
  user: UserId,
  at?: Date,
): Promise<ReplayRead> {
  // The replay uses one transaction snapshot and one database connection.
  // Finish each read before sending the next query on that connection.
  const account = await readAccountFacts(tx, user, at);
  // react-doctor-disable-next-line react-doctor/async-parallel, react-doctor/server-sequential-independent-await
  const fights = await readFights(tx, user, account);
  // react-doctor-disable-next-line react-doctor/server-sequential-independent-await
  const { questIds, ...recorded } = await readEventFacts(tx, user, account);
  // react-doctor-disable-next-line react-doctor/server-sequential-independent-await
  const tasks = await readTaskFacts(tx, user, account);
  // react-doctor-disable-next-line react-doctor/server-sequential-independent-await
  const words = await readWordFacts(tx, user, account);

  const { now, open } = account;
  const midnights = [account.timeZone, ...open.values()].map((zone) =>
    startOfDate(addDays(localDate(now, zone), 1), zone).getTime(),
  );
  const millisecondsLeft = Math.min(...midnights) - now.getTime();
  return {
    ...replayActivity(
      { ...account, ...recorded, fights, tasks, words },
      account.counts,
    ),
    openFight: fights.find(({ closedAt }) => closedAt === null),
    questIds: [...new Set([...open.keys(), ...questIds])],
    secondsLeft: Math.max(
      1,
      Math.floor(millisecondsLeft / MILLISECONDS_PER_SECOND),
    ),
  };
}

async function readActivityNow(user: UserId): Promise<Activity> {
  "use cache";
  const { activity, questIds, secondsLeft } = await withAppErrors(
    "readActivityNow",
    () =>
      getDb().transaction((tx) => replayFrom(tx, user), {
        isolationLevel: "repeatable read",
        accessMode: "read only",
      }),
  );
  keepRead(user, questIds, secondsLeft);
  return activity;
}

export { type ReplayRead, readActivityNow, replayFrom };
