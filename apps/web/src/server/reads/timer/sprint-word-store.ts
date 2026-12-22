import { and, eq, gte, lt, ne, type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type {
  FollowedTimer,
  Sprint,
  SprintWords,
} from "@/domain/timer/sprints.ts";
import { getDb } from "@/server/infrastructure/db/client.ts";
import {
  keepGrimoireRead,
  keepGrimoiresRead,
} from "@/server/infrastructure/db/grimoire-read-cache.ts";
import {
  grimoireOpenTo,
  passageOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { essayWordChanges } from "@/server/infrastructure/db/tables/essays.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { timerPath } from "@/shared/paths/timer-path.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";
import { sprintStartMs, timerPhaseAt } from "@/shared/rules/timer/schedule.ts";
import { isSameSchedule } from "@/shared/rules/timer/sprints.ts";

async function sprintTimeZone(
  user: UserId,
  questId: GrimoireId | undefined,
): Promise<string | undefined> {
  "use cache";
  const db = getDb();
  if (questId === undefined) {
    await keepGrimoiresRead(user);
    const [account] = await db
      .select({ timeZone: users.timeZone })
      .from(users)
      .where(eq(users.id, user));
    return account?.timeZone;
  }
  keepGrimoireRead(user, questId);
  const [owner] = await db
    .select({ timeZone: users.timeZone })
    .from(quests)
    .innerJoin(users, eq(users.id, quests.userId))
    .where(and(eq(quests.id, questId), grimoireOpenTo(user)));
  return owner?.timeZone;
}

interface SaveDelta {
  readonly at: number;
  readonly words: number;
}

async function sprintChanges(
  user: UserId,
  questId: GrimoireId | undefined,
  since: number,
  until: number,
): Promise<readonly SaveDelta[] | undefined> {
  "use cache";
  if (questId === undefined) {
    await keepGrimoiresRead(user);
  } else {
    keepGrimoireRead(user, questId);
  }
  const db = getDb();
  let scopedGrimoire: SQL | undefined;
  if (questId !== undefined) {
    scopedGrimoire = eq(passages.questId, questId);
  }
  const scope = and(
    passageOpenTo(user),
    eq(passages.type, "essay"),
    scopedGrimoire,
  );
  const rows = await db
    .select({
      at: essayWordChanges.at,
      words:
        sql<number>`sum(${essayWordChanges.wordsAfter} - ${essayWordChanges.wordsBefore})`.mapWith(
          Number,
        ),
    })
    .from(essayWordChanges)
    .innerJoin(passages, eq(passages.id, essayWordChanges.essayId))
    .where(
      and(
        scope,
        eq(essayWordChanges.userId, user),
        eq(essayWordChanges.kind, "save"),
        ne(essayWordChanges.wordsBefore, essayWordChanges.wordsAfter),
        gte(essayWordChanges.at, new Date(since)),
        lt(essayWordChanges.at, new Date(until)),
      ),
    )
    .groupBy(essayWordChanges.at)
    .orderBy(essayWordChanges.at);
  if (rows.length === 0) {
    const [essay] = await db
      .select({ id: passages.id })
      .from(passages)
      .where(scope)
      .limit(1);
    if (essay === undefined) {
      return undefined;
    }
  }
  return rows.map(({ at, words }) => ({ at: at.getTime(), words }));
}

// The earliest work needed may precede midnight. A break that crosses
// midnight still displays the words of the work period just ended.
function readFrom(
  timers: readonly FollowedTimer[],
  followed: FollowedTimer,
  dayStart: number,
): number {
  const { schedule, fromMs } = followed;
  const sprintStart =
    sprintStartMs(schedule, Math.max(dayStart, fromMs)) ?? schedule.startMs;
  const first = timers.find(
    (timer) =>
      isSameSchedule(timer.schedule, schedule) &&
      (timer.untilMs ?? Number.POSITIVE_INFINITY) > sprintStart,
  );
  return Math.max(sprintStart, first?.fromMs ?? fromMs);
}

// The work period under way at an instant, on the schedule followed then.
function sprintAt(
  timers: readonly FollowedTimer[],
  at: number,
): Pick<Sprint, "schedule" | "startMs"> | undefined {
  const timer = timers.find(
    ({ untilMs }) => untilMs === undefined || untilMs > at,
  );
  if (
    timer === undefined ||
    at < Math.max(timer.fromMs, timer.schedule.startMs)
  ) {
    return undefined;
  }
  const { schedule } = timer;
  const phase = timerPhaseAt(schedule, at);
  if (phase.kind !== "work") {
    return undefined;
  }
  return { schedule, startMs: phase.startMs };
}

function countSprints(
  timers: readonly FollowedTimer[],
  changes: readonly SaveDelta[],
  dayStart: number,
  nowMs: number,
): readonly Sprint[] {
  const sprints = new Map<string, Sprint>();
  for (const { at, words } of changes) {
    const sprint = sprintAt(timers, at);
    if (at > nowMs || sprint === undefined) {
      continue;
    }
    const { schedule, startMs } = sprint;
    const key = `${timerPath(schedule)}/${startMs}`;
    const previous = sprints.get(key);
    sprints.set(key, {
      schedule,
      startMs,
      words: (previous?.words ?? 0) + words,
      writtenToday: previous?.writtenToday === true || at >= dayStart,
    });
  }
  return [...sprints.values()].sort((a, b) => a.startMs - b.startMs);
}

// A window bounds when its schedule was followed. Each receipt belongs to
// its window's half-open work period. The same ledger serves both scopes.
function readSprintWords(
  user: UserId,
  questId: GrimoireId | undefined,
  timers: readonly FollowedTimer[],
  now: Date,
): Promise<SprintWords | undefined> {
  return withAppErrors(
    "readSprintWords",
    async (): Promise<SprintWords | undefined> => {
      const timeZone = await sprintTimeZone(user, questId);
      if (timeZone === undefined) {
        return undefined;
      }
      const day = localDate(now, timeZone);
      const dayStart = startOfDate(day, timeZone).getTime();
      const nextDayMs = startOfDate(addDays(day, 1), timeZone).getTime();
      const nowMs = now.getTime();
      const since = timers.reduce((earliest, followed) => {
        if (
          followed.fromMs <= nowMs &&
          (followed.untilMs ?? Number.POSITIVE_INFINITY) > dayStart
        ) {
          return Math.min(earliest, readFrom(timers, followed, dayStart));
        }
        return earliest;
      }, dayStart);
      const changes = await sprintChanges(user, questId, since, nextDayMs);
      if (changes === undefined) {
        return undefined;
      }
      return {
        msUntilNextDay: nextDayMs - nowMs,
        timeZone,
        sprints: countSprints(timers, changes, dayStart, nowMs),
      };
    },
  );
}

export { readSprintWords };
