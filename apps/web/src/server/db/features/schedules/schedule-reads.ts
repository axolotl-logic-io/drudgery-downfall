// The schedules of the passages in the user's Active grimoires: the one
// that colors the header now, and today's passages on Home with their
// tasks.

import { and, asc, eq, inArray } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import { PASSAGE_KIND } from "@/domain/passages/passage.ts";
import {
  SCHEDULE_REQUEST,
  type ScheduleColor,
  type ScheduleTask,
  type TodayPassage,
} from "@/domain/schedules/passage-schedule.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { CHECKED_OFF_NOW } from "@/server/db/shared/grimoire-today.ts";
import {
  grimoireOpenTo,
  passageOpenTo,
  passageScheduleOpenTo,
  taskOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import {
  passageSchedules,
  passages,
  tasks,
} from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { systemNow } from "@/shared/clock.ts";
import {
  byStartTime,
  isActiveAt,
  isOnWeekday,
  weekTimeIn,
} from "@/shared/rules/schedules/schedule-hours.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

const SECOND_MS = 1000;

type ScheduledPassage = Omit<TodayPassage, "hours" | "tasks"> & {
  readonly id: string;
  readonly days: readonly number[];
  readonly startMinute: number;
  readonly endMinute: number;
  // A task's check-off lasts by the day of its grimoire's owner.
  readonly ownerTimeZone: string;
};

// Seconds from now to the end of the day in a time zone, at least one.
function secondsLeftInDay(now: Date, timeZone: string): number {
  const tomorrow = addDays(localDate(now, timeZone), 1);
  const milliseconds =
    startOfDate(tomorrow, timeZone).getTime() - now.getTime();
  return Math.max(1, Math.ceil(milliseconds / SECOND_MS));
}

// The schedules of the passages in the user's Active grimoires, in the
// order of their day. Schedules with the same hours keep the order of their
// grimoires and passages. The same query gives every grimoire open to the
// user, whose tags the read keeps, so the first schedule in any of them
// expires it.
async function readScheduledPassages(
  user: UserId,
): Promise<readonly ScheduledPassage[]> {
  "use cache";
  return await withAppErrors("readScheduledPassages", async () => {
    const db = getDb();
    const scheduled = db
      .select({
        id: passageSchedules.id,
        days: passageSchedules.days,
        startMinute: passageSchedules.startMinute,
        endMinute: passageSchedules.endMinute,
        color: passageSchedules.color,
        createdAt: passageSchedules.createdAt,
        listId: passageSchedules.listId,
        questId: passages.questId,
        name: passages.name,
        type: passages.type,
        position: passages.position,
      })
      .from(passageSchedules)
      .innerJoin(passages, eq(passages.id, passageSchedules.listId))
      .where(and(passageScheduleOpenTo(user), passageOpenTo(user)))
      .as("scheduled");
    // One row for each schedule in an Active grimoire, and one for each
    // other grimoire, without a schedule.
    const rows = await db
      .select({
        questId: quests.id,
        grimoire: quests.name,
        ownerTimeZone: users.timeZone,
        id: scheduled.id,
        days: scheduled.days,
        startMinute: scheduled.startMinute,
        endMinute: scheduled.endMinute,
        color: scheduled.color,
        listId: scheduled.listId,
        name: scheduled.name,
        type: scheduled.type,
      })
      .from(quests)
      .innerJoin(users, eq(users.id, quests.userId))
      .leftJoin(
        scheduled,
        and(eq(scheduled.questId, quests.id), eq(quests.status, "active")),
      )
      .where(grimoireOpenTo(user))
      .orderBy(
        asc(quests.createdAt),
        asc(scheduled.position),
        asc(scheduled.createdAt),
        asc(scheduled.id),
      );
    keepRead(
      user,
      rows.flatMap(({ questId }) => parseGrimoireId(questId) ?? []),
    );
    return byStartTime(
      rows.flatMap(
        ({ id, days, startMinute, endMinute, color, ...passage }) => {
          const schedule = SCHEDULE_REQUEST.safeParse({
            days,
            startMinute,
            endMinute,
            color,
          }).data;
          const questId = parseGrimoireId(passage.questId);
          const type = PASSAGE_KIND.safeParse(passage.type).data;
          const { listId, name } = passage;
          if (
            id === null ||
            listId === null ||
            name === null ||
            schedule === undefined ||
            questId === undefined ||
            type === undefined
          ) {
            return [];
          }
          return [{ ...passage, ...schedule, id, listId, name, questId, type }];
        },
      ),
    );
  });
}

// The schedule running now in the user's time zone, whose passage's name
// and color the header takes. When several overlap, the one that started
// first.
async function readScheduleHeader(
  user: UserId,
  timeZone: string,
): Promise<
  { readonly name: string; readonly color: ScheduleColor } | undefined
> {
  const now = weekTimeIn(systemNow(), timeZone);
  const running = (await readScheduledPassages(user)).find((candidate) =>
    isActiveAt(candidate, now),
  );
  if (running === undefined) {
    return undefined;
  }
  return { name: running.name, color: running.color };
}

// The tasks of the task passages, with check-off state, in their order.
function tasksOf(
  passageIds: readonly string[],
  user: UserId,
): Promise<(ScheduleTask & { readonly listId: string })[]> {
  return withAppErrors("readTodaySchedules", () =>
    getDb()
      .select({
        id: tasks.id,
        text: tasks.text,
        listId: tasks.listId,
        checkedOff: CHECKED_OFF_NOW.mapWith(Boolean),
      })
      .from(tasks)
      .where(and(inArray(tasks.listId, [...passageIds]), taskOpenTo(user)))
      .orderBy(asc(tasks.position), asc(tasks.id)),
  );
}

// The passages scheduled today, ordered by their earliest start, each with
// its stretches of time today in start order and, for a task passage, its
// tasks.
async function readTodaySchedules(
  user: UserId,
  timeZone: string,
): Promise<{
  readonly today: string;
  readonly passages: readonly TodayPassage[];
}> {
  "use cache";
  const now = systemNow();
  const today = localDate(now, timeZone);
  const weekday = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  const todays = (await readScheduledPassages(user)).filter((schedule) =>
    isOnWeekday(schedule, weekday),
  );
  const withTasks = todays.filter(({ type }) => type === "task");
  // Kept until the user's day ends, or sooner the day of an owner whose tasks
  // it shows. readScheduledPassages adds the tags of every open grimoire.
  const timeZones = new Set([
    timeZone,
    ...withTasks.map(({ ownerTimeZone }) => ownerTimeZone),
  ]);
  keepRead(
    user,
    [],
    Math.min(...[...timeZones].map((zone) => secondsLeftInDay(now, zone))),
  );
  let rows: Awaited<ReturnType<typeof tasksOf>> = [];
  if (withTasks.length > 0) {
    rows = await tasksOf(
      [...new Set(withTasks.map(({ listId }) => listId))],
      user,
    );
  }
  // Today's schedules come in start order, so each passage's first one is
  // its earliest, and the passages follow their earliest start.
  const byPassage = Map.groupBy(todays, ({ listId }) => listId);
  const scheduled = [...byPassage.values()].flatMap((schedules) => {
    const [first] = schedules;
    if (first === undefined) {
      return [];
    }
    const { questId, listId, name, type, grimoire, color } = first;
    return [
      {
        questId,
        listId,
        name,
        type,
        grimoire,
        color,
        hours: schedules.map(({ id, startMinute, endMinute }) => ({
          id,
          startMinute,
          endMinute,
        })),
        tasks: rows
          .filter((task) => task.listId === listId)
          .map(({ id, text, checkedOff }) => ({ id, text, checkedOff })),
      },
    ];
  });
  return { today, passages: scheduled };
}

export { readScheduleHeader, readTodaySchedules };
