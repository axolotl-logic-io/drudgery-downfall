import { and, eq, gte, ne, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { MS_PER_DAY, MS_PER_HOUR } from "@/constants/shared/time.ts";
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
import { sprintStartMs, timerPhaseAt } from "@/util/features/timer/schedule.ts";
import { isSameSchedule } from "@/util/features/timer/sprints.ts";
import { timerPath } from "@/util/features/timer/timer-path.ts";
import { addDays, localDate, startOfDate } from "@/util/shared/local-date.ts";

// A day when the clocks go back an hour.
const LONGEST_DAY_MS: number = MS_PER_DAY + MS_PER_HOUR;

interface SaveDelta {
  readonly at: number;
  readonly words: number;
}

interface SprintChanges {
  // The time zone of each grimoire read, its owner's.
  readonly timeZones: readonly string[];
  readonly hasEssays: boolean;
  readonly changes: readonly SaveDelta[];
}

const GRIMOIRE_FIELDS = { id: grimoires.id, timeZone: users.timeZone } as const;

// The grimoires whose essays count. This isn't OPEN_GRIMOIRES
// (src/server/shared/db/open-grimoires.ts), which can't be narrowed to one
// grimoire and reads the clock: the caller works out the day here, so that the
// read stays the same, and kept, for the whole day.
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

// The user's saves since an instant in the essays of one grimoire, or of every
// grimoire open to them, with what else the count of sprints needs.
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
    // One row without columns, so the read answers even with no open grimoire.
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

// The earliest instant whose saves the sprints of a day can hold.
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

// An instant no later than the start of today in any time zone. It stays the
// same for a whole UTC day, so the saves read from it can stay cached.
function earliestDayStart(nowMs: number): number {
  return nowMs - (nowMs % MS_PER_DAY) - LONGEST_DAY_MS;
}

// A window bounds when its schedule was followed. Each receipt belongs to its
// window's half-open work period. The same ledger serves both scopes: a
// grimoire's day is its owner's, and the day across grimoires is the user's
// own.
// The owner's time zone comes with the saves, so the read starts early
// enough for any time zone and the exact start is applied here.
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
  );
}

export { readSprintWords };
