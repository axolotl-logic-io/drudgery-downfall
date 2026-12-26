import { and, eq, gte, ne, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { User } from "@/domain/features/accounts/user.ts";
import type {
  FollowedTimer,
  Sprint,
  SprintWords,
} from "@/domain/features/timer/sprints.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import {
  isAnyOf,
  type StatementPart,
  statementPart,
} from "@/server/shared/db/statement-part.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { MS_PER_DAY, MS_PER_HOUR } from "@/shared/constants/time.ts";
import {
  sprintStartMs,
  timerPhaseAt,
} from "@/shared/features/timer/schedule.ts";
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

const GRIMOIRE_FIELDS = { id: grimoires.id, timeZone: users.timeZone } as const;

const GRIMOIRES: StatementPart<typeof GRIMOIRE_FIELDS> = statementPart(
  "sprint_grimoire",
  GRIMOIRE_FIELDS,
);

const ESSAY_FIELDS = { id: passages.id } as const;

const ESSAYS: StatementPart<typeof ESSAY_FIELDS> = statementPart(
  "essay",
  ESSAY_FIELDS,
);

const CHANGE_FIELDS = {
  at: essayWordChanges.at,
  words:
    sql`sum(${essayWordChanges.wordsAfter} - ${essayWordChanges.wordsBefore})::text`.mapWith(
      Number,
    ),
} as const;

async function readSprintChanges(
  user: UserId,
  grimoireId: GrimoireId | undefined,
  since: number,
): Promise<SprintChanges> {
  "use cache";
  const isChosen = grimoireId && eq(grimoires.id, grimoireId);
  const query = new QueryBuilder();
  const grimoireIds = query
    .select({ id: GRIMOIRES.columns.id })
    .from(GRIMOIRES.table);
  const essayIds = query.select({ id: ESSAYS.columns.id }).from(ESSAYS.table);
  const [read] = await getDb()
    .with(
      GRIMOIRES.as((select) =>
        select
          .from(grimoires)
          .innerJoin(users, eq(users.id, grimoires.userId))
          .where(and(grimoireOpenTo(user), isChosen)),
      ),
      ESSAYS.as((select) =>
        select
          .from(passages)
          .where(
            and(
              isAnyOf(passages.grimoireId, grimoireIds),
              eq(passages.type, "essay"),
            ),
          ),
      ),
    )
    .select({
      grimoires: readRows(GRIMOIRES.columns, (select) =>
        select.from(GRIMOIRES.table),
      ),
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
    read.grimoires.map(({ id }) => id),
  );
  return {
    timeZones: read.grimoires.map(({ timeZone }) => timeZone),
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
  const sprintStart =
    sprintStartMs(schedule, Math.max(dayStart, fromMs)) ?? schedule.startMs;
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

function firstSaveMs(
  timers: readonly FollowedTimer[],
  dayStart: number,
  nowMs: number,
): number {
  return timers.reduce((earliest, followed) => {
    if (
      followed.fromMs <= nowMs &&
      (followed.untilMs ?? Number.POSITIVE_INFINITY) > dayStart
    ) {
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
  grimoireId: GrimoireId | undefined,
  timers: readonly FollowedTimer[],
  now: Date,
): Promise<SprintWords | undefined> {
  return withAppErrors(
    "readSprintWords",
    async (): Promise<SprintWords | undefined> => {
      const nowMs = now.getTime();
      const { timeZones, hasEssays, changes } = await readSprintChanges(
        user.id,
        grimoireId,
        firstSaveMs(timers, earliestDayStart(nowMs), nowMs),
      );
      let timeZone: string | undefined = user.timeZone;
      if (grimoireId !== undefined) {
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
