// The check-off history and recurring tasks of a quest, for its streaks
// (src/shared/domain/streaks/streaks.ts).
import { and, asc, eq, exists, gte, lt, sql } from "drizzle-orm";
import {
  checkOffInGrimoireOpenTo,
  grimoireOpenTo,
  passageOpenTo,
  spellOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { lockAccountForWrite } from "@/server/writes/accounts/users-store.ts";
import { getDb, inTransaction } from "@/server/infrastructure/db/client.ts";
import { databaseInstant, databaseNow } from "@/server/infrastructure/db/database-clock.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { events } from "@/server/infrastructure/db/tables/events.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages, spells } from "@/server/infrastructure/db/tables/passages.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { recordCheckOff } from "@/server/writes/experience/experience-store.ts";
import {
  keepGrimoireReadToday,
  keepGrimoiresReadToday,
} from "@/server/reads/grimoires/grimoire-reads.ts";
import { type GrimoireId, parseGrimoireId, type UserId } from "@/shared/domain/ids.ts";
import { checkedOffAt } from "@/server/shared/grimoires/grimoire-today.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { lockPassageGrimoires } from "@/server/writes/passages/passage-moves.ts";
import { SPELL_ID } from "@/shared/domain/passages/spell.ts";
import { changeWithin } from "@/server/writes/passages/spell-store.ts";
import {
  addPeriods,
  HISTORY_DAYS,
  localDate,
  type MarkChange,
  periodOf,
  STREAK_TABLE_PERIODS,
  type TaskHistory,
  type TrackedTask,
} from "@/shared/domain/streaks/streaks.ts";

// An Active quest's recurring tasks and its check-off history, for Home's
// table of streaks across quests.
interface StreakGrimoire {
  readonly quest: { readonly id: GrimoireId; readonly name: string };
  readonly history: TaskHistory;
  readonly tasks: readonly TrackedTask[];
}

// The quest's check-off history at the instant now, in its owner's time
// zone, or undefined when the quest isn't open to user. It is read inside a
// cached read, which it keeps until the quest's next midnight.
async function readTaskHistory(
  user: UserId,
  questId: GrimoireId,
  now: Date,
): Promise<TaskHistory | undefined> {
  await keepGrimoireReadToday(user, questId);
  return await withAppErrors("readTaskHistory", async () => {
    const db = getDb();
    const [quest] = await db
      .select({
        timeZone: users.timeZone,
        today: sql<string>`(${databaseInstant(now)} at time zone ${users.timeZone})::date::text`,
      })
      .from(quests)
      .innerJoin(users, eq(users.id, quests.userId))
      .where(and(eq(quests.id, questId), grimoireOpenTo(user)));
    if (quest === undefined) {
      return;
    }
    const rows = await db
      .selectDistinct({
        source: events.source,
        date: sql<string>`coalesce(${events.checkOffDay}, (${events.gainedAt} at time zone ${quest.timeZone})::date)::text`,
      })
      .from(events)
      .where(
        and(
          eq(events.questId, questId),
          checkOffInGrimoireOpenTo(user),
          gte(
            events.gainedAt,
            sql`${databaseInstant(now)} - make_interval(days => ${HISTORY_DAYS + 1})`,
          ),
        ),
      );
    const dates = new Map<number, string[]>();
    for (const { source, date } of rows) {
      const number = Number(source);
      if (Number.isInteger(number)) {
        dates.set(number, [...(dates.get(number) ?? []), date]);
      }
    }
    return {
      today: quest.today,
      timeZone: quest.timeZone,
      checkOffs: [...dates].map(([number, each]) => ({
        number,
        dates: each.toSorted(),
      })),
    };
  });
}

// The quest's recurring tasks, in list order, across its task lists, each
// done or not at the instant now. It is read inside a cached read, which it
// keeps until the quest's next midnight.
async function readRecurringTasks(
  user: UserId,
  questId: GrimoireId,
  now: Date,
): Promise<TrackedTask[]> {
  await keepGrimoireReadToday(user, questId);
  return await withAppErrors("readRecurringTasks", async () => {
    const rows = await getDb()
      .select({
        number: spells.taskNumber,
        text: spells.text,
        cadence: spells.cadence,
        done: checkedOffAt(now).mapWith(Boolean),
        createdAt: spells.createdAt,
      })
      .from(spells)
      .innerJoin(passages, eq(passages.id, spells.listId))
      .where(
        and(
          eq(spells.questId, questId),
          spellOpenTo(user),
          passageOpenTo(user),
          eq(spells.recurring, true),
        ),
      )
      .orderBy(passages.position, spells.position, spells.id);
    return rows.flatMap(({ number, ...task }) => {
      if (number === null) {
        return [];
      }
      return [{ number, ...task }];
    });
  });
}

// Every Active quest open to the user that has a recurring task, oldest
// first, with its recurring tasks and check-off history now, by the
// database's clock.
async function readStreakGrimoires(
  user: UserId,
  at?: Date,
): Promise<readonly StreakGrimoire[]> {
  "use cache";
  await keepGrimoiresReadToday(user);
  return await withAppErrors("readStreakQuests", async () => {
    const db = getDb();
    const rows = await db
      .select({ id: quests.id, name: quests.name })
      .from(quests)
      .where(
        and(
          grimoireOpenTo(user),
          eq(quests.status, "active"),
          exists(
            db
              .select({ id: spells.id })
              .from(spells)
              .where(
                and(eq(spells.questId, quests.id), eq(spells.recurring, true)),
              ),
          ),
        ),
      )
      .orderBy(asc(quests.createdAt), asc(quests.id));
    const now = at ?? (await databaseNow());
    const found = await Promise.all(
      rows.map(async ({ id, name }) => {
        const questId = parseGrimoireId(id);
        if (questId === undefined) {
          return [];
        }
        const [history, tasks] = await Promise.all([
          readTaskHistory(user, questId, now),
          readRecurringTasks(user, questId, now),
        ]);
        if (history === undefined) {
          return [];
        }
        return [{ quest: { id: questId, name }, history, tasks }];
      }),
    );
    return found.flat();
  });
}

// Mark the selected period by the quest owner's clock. The current period
// uses the ordinary check-off and its Undo. Earlier periods edit history.
async function markTaskPeriod(
  user: UserId,
  questId: GrimoireId,
  change: MarkChange,
  now?: Date,
): Promise<boolean> {
  const marked = await withAppErrors("markTaskPeriod", () =>
    inTransaction(async (tx) => {
      if (!(await lockAccountForWrite(tx, user))) {
        return false;
      }
      const [quest] = await lockPassageGrimoires(tx, user, [questId]);
      if (quest?.status !== "active") {
        return false;
      }
      const [task] = await tx
        .select({
          id: spells.id,
          listId: spells.listId,
          createdAt: spells.createdAt,
          cadence: spells.cadence,
          timeZone: users.timeZone,
          today: sql<string>`(${databaseInstant(now)} at time zone ${users.timeZone})::date::text`,
        })
        .from(spells)
        .innerJoin(quests, eq(quests.id, spells.questId))
        .innerJoin(users, eq(users.id, quests.userId))
        .where(
          and(
            eq(spells.questId, questId),
            eq(spells.taskNumber, change.number),
            eq(spells.recurring, true),
            spellOpenTo(user),
          ),
        )
        .for("update", { of: spells });
      if (task === undefined) {
        return false;
      }
      const { cadence, timeZone, today } = task;
      const period = periodOf(change.date, cadence);
      const current = periodOf(today, cadence);
      if (period === current) {
        const version = await changeWithin(
          tx,
          user,
          { questId, listId: PASSAGE_ID.parse(task.listId) },
          {
            kind: "check",
            id: SPELL_ID.parse(task.id),
            checkedOff: change.done,
          },
        );
        return typeof version === "number";
      }
      if (
        period > current ||
        period < addPeriods(today, cadence, 1 - STREAK_TABLE_PERIODS)
      ) {
        return false;
      }
      const ownerDate = sql`coalesce(${events.checkOffDay}, (${events.gainedAt} at time zone ${timeZone})::date)`;
      const inPeriod = and(
        eq(events.questId, questId),
        eq(events.event, "checking-off"),
        eq(events.source, String(change.number)),
        gte(ownerDate, sql`${period}::date`),
        lt(ownerDate, sql`${addPeriods(period, cadence, 1)}::date`),
      );
      if (!change.done) {
        await tx.delete(events).where(inPeriod);
        return true;
      }
      const [already] = await tx
        .select({ id: events.id })
        .from(events)
        .where(inPeriod)
        .limit(1);
      // The period's first date, or the date the task was added when that
      // falls inside the period, so the check-off counts after it.
      const added = localDate(task.createdAt, timeZone);
      let date = period;
      if (periodOf(added, cadence) === period) {
        date = added;
      }
      if (already === undefined) {
        // Noon that day, well inside it in the owner's time zone.
        await recordCheckOff(
          tx,
          { user, questId },
          { source: String(change.number), cadence },
          {
            gainedAt: sql`(${date}::date + time '12:00') at time zone ${task.timeZone}`,
            recordedAt: now ?? (await databaseNow(tx)),
          },
        );
      }
      return true;
    }),
  );
  expireReads({ accounts: [user], quests: [questId] });
  return marked;
}

export type { StreakGrimoire };
export {
  markTaskPeriod,
  readRecurringTasks,
  readStreakGrimoires,
  readTaskHistory,
};
