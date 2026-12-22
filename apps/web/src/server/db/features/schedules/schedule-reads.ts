// The schedules of the passages in the user's Active grimoires: the one
// that colors the header now, and today's passages on Home with their
// tasks. Also one passage's schedules, which its settings list.

import { and, asc, eq, inArray } from "drizzle-orm";
import type { GrimoireId } from "@/domain/ids.ts";
import { GRIMOIRE_ID, type UserId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import { PASSAGE_KIND } from "@/domain/passages/passage.ts";
import {
  type PassageSchedule,
  SCHEDULE_REQUEST,
  type ScheduleColor,
  type ScheduleTask,
  type TodayPassage,
} from "@/domain/schedules/passage-schedule.ts";
import { getDb, type Transaction } from "@/server/db/shared/client.ts";
import {
  keepGrimoiresRead,
  keepGrimoiresReadToday,
} from "@/server/db/shared/grimoire-read-cache.ts";
import { CHECKED_OFF_NOW } from "@/server/db/shared/grimoire-today.ts";
import {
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
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { systemNow } from "@/shared/clock.ts";
import {
  byStartTime,
  isActiveAt,
  isOnWeekday,
  weekTimeIn,
} from "@/shared/rules/schedules/schedule-hours.ts";

const SECOND_MS = 1000;
const MIDNIGHT_SEARCH_MS = 108_000_000;

type ScheduledPassage = Omit<TodayPassage, "hours" | "tasks"> & {
  readonly id: string;
  readonly days: readonly number[];
  readonly startMinute: number;
  readonly endMinute: number;
};

function scheduleDay(timeZone: string): {
  readonly today: string;
  readonly seconds: number;
} {
  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const now = systemNow().getTime();
  const today = formatter.format(now);
  let low = now;
  let high = now + MIDNIGHT_SEARCH_MS;
  while (high - low > SECOND_MS) {
    const middle = Math.floor((low + high) / 2);
    if (formatter.format(middle) === today) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return { today, seconds: Math.max(1, Math.ceil((high - now) / SECOND_MS)) };
}

// The schedules of the passages in the user's Active grimoires, in the
// order of their day. Schedules with the same hours keep the order of their
// grimoires and passages.
async function readScheduledPassages(
  user: UserId,
): Promise<readonly ScheduledPassage[]> {
  "use cache";
  keepRead(user, []);
  return await withAppErrors("readScheduledPassages", async () => {
    const rows = await getDb()
      .select({
        id: passageSchedules.id,
        days: passageSchedules.days,
        startMinute: passageSchedules.startMinute,
        endMinute: passageSchedules.endMinute,
        color: passageSchedules.color,
        questId: passages.questId,
        listId: passages.id,
        name: passages.name,
        type: passages.type,
        grimoire: quests.name,
      })
      .from(passageSchedules)
      .innerJoin(passages, eq(passages.id, passageSchedules.listId))
      .innerJoin(quests, eq(quests.id, passages.questId))
      .where(
        and(
          passageScheduleOpenTo(user),
          passageOpenTo(user),
          eq(quests.status, "active"),
        ),
      )
      .orderBy(
        asc(quests.createdAt),
        asc(passages.position),
        asc(passageSchedules.createdAt),
        asc(passageSchedules.id),
      );
    await keepGrimoiresRead(user);
    return byStartTime(
      rows.flatMap(({ days, startMinute, endMinute, color, ...passage }) => {
        const schedule = SCHEDULE_REQUEST.safeParse({
          days,
          startMinute,
          endMinute,
          color,
        }).data;
        const questId = GRIMOIRE_ID.safeParse(passage.questId).data;
        const type = PASSAGE_KIND.safeParse(passage.type).data;
        if (
          schedule === undefined ||
          questId === undefined ||
          type === undefined
        ) {
          return [];
        }
        return [{ ...passage, ...schedule, questId, type }];
      }),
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
  const { today, seconds } = scheduleDay(timeZone);
  keepRead(user, [], seconds);
  const weekday = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  const todays = (await readScheduledPassages(user)).filter((schedule) =>
    isOnWeekday(schedule, weekday),
  );
  // Today's schedules come in start order, so each passage's first one is
  // its earliest, and the passages follow their earliest start.
  const byPassage = new Map<string, Omit<TodayPassage, "tasks">>();
  for (const schedule of todays) {
    const { id, startMinute, endMinute, questId, listId, name, type } =
      schedule;
    const hours = { id, startMinute, endMinute };
    const found = byPassage.get(listId);
    if (found === undefined) {
      byPassage.set(listId, {
        questId,
        listId,
        name,
        type,
        grimoire: schedule.grimoire,
        color: schedule.color,
        hours: [hours],
      });
    } else {
      byPassage.set(listId, {
        ...found,
        hours: [...found.hours, hours],
      });
    }
  }
  const taskPassages = [...byPassage.values()]
    .filter(({ type }) => type === "task")
    .map(({ listId }) => listId);
  let rows: Awaited<ReturnType<typeof tasksOf>> = [];
  if (taskPassages.length > 0) {
    rows = await tasksOf(taskPassages, user);
  }
  await keepGrimoiresReadToday(user);
  const scheduled = [...byPassage.values()].map((passage) => ({
    ...passage,
    tasks: rows
      .filter(({ listId }) => listId === passage.listId)
      .map(({ id, text, checkedOff }) => ({ id, text, checkedOff })),
  }));
  return { today, passages: scheduled };
}

interface PassageAddress {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
}

type Db = Transaction | ReturnType<typeof getDb>;

// The passage's schedules in start-time order, or undefined when the
// passage isn't open to user.
async function schedulesOf(
  db: Db,
  user: UserId,
  { questId, listId }: PassageAddress,
): Promise<readonly PassageSchedule[] | undefined> {
  const [passage] = await db
    .select({ id: passages.id })
    .from(passages)
    .where(
      and(
        eq(passages.questId, questId),
        eq(passages.id, listId),
        passageOpenTo(user),
      ),
    );
  if (passage === undefined) {
    return undefined;
  }
  const rows = await db
    .select({
      id: passageSchedules.id,
      days: passageSchedules.days,
      startMinute: passageSchedules.startMinute,
      endMinute: passageSchedules.endMinute,
      color: passageSchedules.color,
    })
    .from(passageSchedules)
    .where(
      and(eq(passageSchedules.listId, listId), passageScheduleOpenTo(user)),
    )
    .orderBy(
      asc(passageSchedules.startMinute),
      asc(passageSchedules.createdAt),
      asc(passageSchedules.id),
    );
  return rows.flatMap(({ id, ...fields }) => {
    const schedule = SCHEDULE_REQUEST.safeParse(fields).data;
    if (schedule === undefined) {
      return [];
    }
    return [{ id, ...schedule }];
  });
}

function readPassageSchedules(
  user: UserId,
  passage: PassageAddress,
): Promise<readonly PassageSchedule[] | undefined> {
  return withAppErrors("readPassageSchedules", () =>
    schedulesOf(getDb(), user, passage),
  );
}

export {
  type PassageAddress,
  readPassageSchedules,
  readScheduleHeader,
  readTodaySchedules,
  schedulesOf,
};
