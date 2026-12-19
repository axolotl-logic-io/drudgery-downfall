// The activities in the Schedule passages of the user's Active grimoires:
// the one that colors the header now, and today's on Home with their
// linked tasks.
import { and, asc, eq, inArray, or } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import {
  keepGrimoiresRead,
  keepGrimoiresReadToday,
} from "@/server/infrastructure/db/grimoire-read-cache.ts";
import { CHECKED_OFF_NOW } from "@/server/infrastructure/db/grimoire-today.ts";
import { passageOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { keepRead } from "@/server/infrastructure/db/read-cache.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import {
  passages,
  spells,
} from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { activeTaskPassage } from "@/server/reads/activities/activity-links.ts";
import type {
  ActivityChoice,
  ScheduledActivity,
  TodayActivity,
} from "@/shared/contracts/activities.ts";
import {
  byStartTime,
  isActiveAt,
  isOnWeekday,
  weekTimeIn,
} from "@/shared/domain/activities/activity-hours.ts";
import {
  type ActivityColor,
  activityPlanOf,
} from "@/shared/domain/activities/activity-plan.ts";
import { systemNow } from "@/shared/domain/clock.ts";
import { GRIMOIRE_ID, type UserId } from "@/shared/domain/ids.ts";

const SECOND_MS = 1000;
const MIDNIGHT_SEARCH_MS = 108_000_000;

function activityDay(timeZone: string): {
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

// The activities in the Schedule passages of the user's Active grimoires,
// in the order of their day. Activities with the same hours keep the order
// of their grimoires and passages.
async function readScheduledActivities(
  user: UserId,
): Promise<readonly ScheduledActivity[]> {
  "use cache";
  keepRead(user, []);
  return await withAppErrors("readScheduledActivities", async () => {
    const rows = await getDb()
      .select({
        id: spells.id,
        name: spells.text,
        activity: spells.activity,
      })
      .from(spells)
      .innerJoin(passages, eq(passages.id, spells.listId))
      .innerJoin(quests, eq(quests.id, passages.questId))
      .where(
        and(
          passageOpenTo(user),
          eq(quests.status, "active"),
          eq(passages.type, "schedule"),
        ),
      )
      .orderBy(
        asc(quests.createdAt),
        asc(passages.position),
        asc(spells.position),
        asc(spells.id),
      );
    await keepGrimoiresRead(user);
    return byStartTime(
      rows.flatMap(({ id, name, activity }) => {
        const plan = activityPlanOf(activity);
        if (plan === undefined) {
          return [];
        }
        return [{ id, name, ...plan }];
      }),
    );
  });
}

// The activity taking place now in the user's time zone, whose color the
// header takes. When several overlap, the one that started first.
async function readActivityHeader(
  user: UserId,
  timeZone: string,
): Promise<
  { readonly name: string; readonly color: ActivityColor } | undefined
> {
  const now = weekTimeIn(systemNow(), timeZone);
  const activity = (await readScheduledActivities(user)).find((candidate) =>
    isActiveAt(candidate, now),
  );
  if (activity === undefined) {
    return undefined;
  }
  return { name: activity.name, color: activity.color };
}

// The task passages and tasks the user can link to an activity, by
// grimoire and passage.
async function readActivityChoices(
  user: UserId,
): Promise<readonly ActivityChoice[]> {
  "use cache";
  keepRead(user, []);
  return await withAppErrors("readActivityChoices", async () => {
    const rows = await getDb()
      .select({
        passageId: passages.id,
        passage: passages.name,
        quest: quests.name,
        taskId: spells.id,
        text: spells.text,
      })
      .from(passages)
      .innerJoin(quests, eq(quests.id, passages.questId))
      .leftJoin(
        spells,
        and(eq(spells.listId, passages.id), eq(spells.questId, quests.id)),
      )
      .where(activeTaskPassage(user))
      .orderBy(
        asc(quests.createdAt),
        asc(passages.position),
        asc(spells.position),
      );
    await keepGrimoiresRead(user);
    const byPassage = new Map<
      string,
      {
        id: string;
        name: string;
        grimoire: string;
        tasks: { id: string; text: string }[];
      }
    >();
    for (const row of rows) {
      let group = byPassage.get(row.passageId);
      if (group === undefined) {
        group = {
          id: row.passageId,
          name: row.passage,
          grimoire: row.quest,
          tasks: [],
        };
        byPassage.set(row.passageId, group);
      }
      if (row.taskId !== null) {
        group.tasks.push({ id: row.taskId, text: row.text ?? "" });
      }
    }
    return [...byPassage.values()];
  });
}

// Today's activities in the order of the day, with the tasks linked to
// each and whether each is checked off today. A task linked to several
// shows under the first.
async function readTodayActivities(
  user: UserId,
  timeZone: string,
): Promise<{
  readonly today: string;
  readonly activities: readonly TodayActivity[];
}> {
  "use cache";
  const { today, seconds } = activityDay(timeZone);
  keepRead(user, [], seconds);
  const weekday = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  const active = (await readScheduledActivities(user)).filter((activity) =>
    isOnWeekday(activity, weekday),
  );
  if (active.length === 0) {
    return { today, activities: [] };
  }
  const passageIds = active.flatMap((activity) => activity.passageIds);
  const taskIds = active.flatMap((activity) => activity.taskIds);
  let rows: Awaited<ReturnType<typeof linkedTasks>> = [];
  if (passageIds.length + taskIds.length > 0) {
    rows = await linkedTasks(user, passageIds, taskIds);
  }
  await keepGrimoiresReadToday(user);
  const seen = new Set<string>();
  const grouped = active.map((activity) => ({
    id: activity.id,
    name: activity.name,
    color: activity.color,
    startMinute: activity.startMinute,
    endMinute: activity.endMinute,
    tasks: rows
      .filter(
        (row) =>
          !seen.has(row.id) &&
          (activity.passageIds.includes(row.listId) ||
            activity.taskIds.includes(row.id)),
      )
      .map((row) => {
        seen.add(row.id);
        return { ...row, questId: GRIMOIRE_ID.parse(row.questId) };
      }),
  }));
  return { today, activities: grouped };
}

// The tasks in the linked task passages and the linked tasks, which the
// user can still see in their Active grimoires.
function linkedTasks(
  user: UserId,
  passageIds: readonly string[],
  taskIds: readonly string[],
): Promise<
  {
    readonly id: string;
    readonly text: string;
    readonly listId: string;
    readonly questId: string;
    readonly passage: string;
    readonly grimoire: string;
    readonly checkedOff: boolean;
  }[]
> {
  return withAppErrors("readTodayActivities", () =>
    getDb()
      .select({
        id: spells.id,
        text: spells.text,
        listId: spells.listId,
        questId: spells.questId,
        passage: passages.name,
        grimoire: quests.name,
        checkedOff: CHECKED_OFF_NOW.mapWith(Boolean),
      })
      .from(spells)
      .innerJoin(passages, eq(passages.id, spells.listId))
      .innerJoin(quests, eq(quests.id, passages.questId))
      .where(
        and(
          activeTaskPassage(user),
          or(
            inArray(spells.listId, [...passageIds]),
            inArray(spells.id, [...taskIds]),
          ),
        ),
      )
      .orderBy(
        asc(quests.createdAt),
        asc(passages.position),
        asc(spells.position),
      ),
  );
}

export { readActivityChoices, readActivityHeader, readTodayActivities };
