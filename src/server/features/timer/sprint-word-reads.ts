import { and, eq, gte, ne, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { User } from "@/domain/features/accounts/user.ts";
import type { FollowedTimer, Sprint, SprintWords } from "@/domain/features/timer/sprints.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { isAnyOf, type StatementPart, statementPart } from "@/server/shared/db/statement-part.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { MS_PER_DAY, MS_PER_HOUR } from "@/shared/constants/time.ts";
import { sprintStartMs, timerPhaseAt } from "@/shared/features/timer/schedule.ts";
import { isSameSchedule } from "@/shared/features/timer/sprints.ts";
import { timerPath } from "@/shared/features/timer/timer-path.ts";
import { addDays, localDate, startOfDate } from "@/shared/local-date.ts";

const LONGEST_DAY_MS: number = MS_PER_DAY + MS_PER_HOUR;

interface SaveDelta {
  readonly at: number;
  readonly words: number;
}

interface SprintChanges {
  readonly timeZones: readonly string[];
  readonly hasEssays: boolean;
  readonly changes: readonly SaveDelta[];
}

const GOAL_FIELDS = { id: goals.id, timeZone: users.timeZone } as const;

const GOALS: StatementPart<typeof GOAL_FIELDS> = statementPart("sprint_goal", GOAL_FIELDS);

const ESSAY_FIELDS = { id: passages.id } as const;

const ESSAYS: StatementPart<typeof ESSAY_FIELDS> = statementPart("essay", ESSAY_FIELDS);

const CHANGE_FIELDS = {
  at: essayWordChanges.at,
  words: sql`sum(${essayWordChanges.wordsAfter} - ${essayWordChanges.wordsBefore})::text`.mapWith(
    Number,
  ),
} as const;

async function readSprintChanges(
  user: UserId,
  goalId: GoalId | undefined,
  since: number,
): Promise<SprintChanges> {
  "use cache";
  const isChosen = goalId && eq(goals.id, goalId);
  const query = new QueryBuilder();
  const goalIds = query.select({ id: GOALS.columns.id }).from(GOALS.table);
  const essayIds = query.select({ id: ESSAYS.columns.id }).from(ESSAYS.table);
  const [read] = await getDb()
    .with(
      GOALS.as((select) =>
        select
          .from(goals)
          .innerJoin(users, eq(users.id, goals.userId))
          .where(and(goalOpenTo(user), isChosen)),
      ),
      ESSAYS.as((select) =>
        select
          .from(passages)
          .where(and(isAnyOf(passages.goalId, goalIds), eq(passages.type, "essay"))),
      ),
    )
    .select({
      goals: readRows(GOALS.columns, (select) => select.from(GOALS.table)),
      hasEssays: sql<boolean>`exists ${essayIds}`,
      changes: readRows(CHANGE_FIELDS, (select) =>
        select
          .from(essayWordChanges)
          .where(
            and(
              eq(essayWordChanges.userId, user),
              eq(essayWordChanges.kind, "save"),
              ne(essayWordChanges.wordsBefore, essayWordChanges.wordsAfter),
              gte(essayWordChanges.at, new Date(since)),
              isAnyOf(essayWordChanges.essayId, essayIds),
            ),
          )
          .groupBy(essayWordChanges.at)
          .orderBy(essayWordChanges.at),
      ),
    })
    .from(sql`(select) as one`);
  if (read === undefined) {
    throw new Error("The sprints' saves came back empty");
  }
  keepRead(
    user,
    read.goals.map(({ id }) => id),
  );
  return {
    timeZones: read.goals.map(({ timeZone }) => timeZone),
    hasEssays: read.hasEssays,
    changes: read.changes.map(({ at, words }) => ({ at: at.getTime(), words })),
  };
}

function readFrom(
  timers: readonly FollowedTimer[],
  followed: FollowedTimer,
  dayStart: number,
): number {
  const { schedule, fromMs } = followed;
  const sprintStart = sprintStartMs(schedule, Math.max(dayStart, fromMs)) ?? schedule.startMs;
  const first = timers.find(
    (timer) =>
      isSameSchedule(timer.schedule, schedule) &&
      (timer.untilMs ?? Number.POSITIVE_INFINITY) > sprintStart,
  );
  return Math.max(sprintStart, first?.fromMs ?? fromMs);
}

function sprintAt(
  timers: readonly FollowedTimer[],
  at: number,
): Pick<Sprint, "schedule" | "startMs"> | undefined {
  const timer = timers.find(({ untilMs }) => untilMs === undefined || untilMs > at);
  if (timer === undefined || at < Math.max(timer.fromMs, timer.schedule.startMs)) {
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

function firstSaveMs(timers: readonly FollowedTimer[], dayStart: number, nowMs: number): number {
  return timers.reduce((earliest, followed) => {
    if (followed.fromMs <= nowMs && (followed.untilMs ?? Number.POSITIVE_INFINITY) > dayStart) {
      return Math.min(earliest, readFrom(timers, followed, dayStart));
    }
    return earliest;
  }, dayStart);
}

function earliestDayStart(nowMs: number): number {
  return nowMs - (nowMs % MS_PER_DAY) - LONGEST_DAY_MS;
}

function readSprintWords(
  user: Pick<User, "id" | "timeZone">,
  goalId: GoalId | undefined,
  timers: readonly FollowedTimer[],
  now: Date,
): Promise<SprintWords | undefined> {
  return withAppErrors(
    "readSprintWords",
    async (): Promise<SprintWords | undefined> => {
      const nowMs = now.getTime();
      const { timeZones, hasEssays, changes } = await readSprintChanges(
        user.id,
        goalId,
        firstSaveMs(timers, earliestDayStart(nowMs), nowMs),
      );
      let timeZone: string | undefined = user.timeZone;
      if (goalId !== undefined) {
        [timeZone] = timeZones;
      }
      if (timeZone === undefined || !hasEssays) {
        return undefined;
      }
      const day = localDate(now, timeZone);
      const dayStart = startOfDate(day, timeZone).getTime();
      const nextDayMs = startOfDate(addDays(day, 1), timeZone).getTime();
      const since = firstSaveMs(timers, dayStart, nowMs);
      return {
        msUntilNextDay: nextDayMs - nowMs,
        timeZone,
        sprints: countSprints(
          timers,
          changes.filter(({ at }) => at >= since),
          dayStart,
          nowMs,
        ),
      };
    },
    user.id,
  );
}

export { readSprintWords };
