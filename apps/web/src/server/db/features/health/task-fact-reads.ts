import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import type { WatchedTask } from "@/domain/health/health.ts";
import type { UserId } from "@/domain/ids.ts";
import { PASSAGE_ID } from "@/domain/passages/passage.ts";
import type { Cadence } from "@/domain/streaks/streaks.ts";
import type { Database } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import {
  checkedOffAt,
  dateInTimeZone,
} from "@/server/db/shared/grimoire-today.ts";
import {
  checkOffInGrimoireOpenTo,
  grimoireOpenTo,
  taskOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { events } from "@/server/db/tables/events.ts";
import { grimoireMembers } from "@/server/db/tables/grimoire-members.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

// The longest period, a month, can start this many days before it ends, so
// check-offs this long before a user's health began can still save a
// period that ends after it.
const LONGEST_PERIOD_DAYS = 31;

function cadenceOf(value: string): Cadence {
  return CADENCES.find((each) => each === value) ?? "daily";
}

// The tasks of quests open to the user in Home's order, with the days each
// was checked off for replaying missed periods and whether it is done now.
// Only recurring tasks of active quests can miss a period.
async function readTaskFacts(
  db: Database,
  user: UserId,
  { since, now }: { readonly since: Date; readonly now: Date },
): Promise<readonly WatchedTask[]> {
  const sinceInstant = databaseInstant(since);
  const isCheckOffOfTask = and(
    checkOffInGrimoireOpenTo(user),
    eq(events.questId, quests.id),
    sql`${events.source} = ${tasks.taskNumber}::text`,
    sql`${events.gainedAt} >= ${sinceInstant} - make_interval(days => ${LONGEST_PERIOD_DAYS})`,
  );
  const gainedOn = dateInTimeZone(
    sql`${events.gainedAt}`,
    sql`${users.timeZone}`,
  );
  const rows = await db
    .select({
      questId: quests.id,
      grimoireName: quests.name,
      status: quests.status,
      timeZone: users.timeZone,
      number: tasks.taskNumber,
      list: tasks.listId,
      text: tasks.text,
      recurring: tasks.recurring,
      cadence: tasks.cadence,
      recurringSince: tasks.recurringSince,
      createdAt: tasks.createdAt,
      watchedFrom:
        sql`greatest(${sinceInstant}, ${grimoireMembers.joinedAt}, ${tasks.movedAt})`.mapWith(
          tasks.createdAt,
        ),
      done: checkedOffAt(now).mapWith(Boolean),
      checkOffDays: sql<string[]>`case
        when ${tasks.recurring} and ${quests.status} = 'active' then array(
          select coalesce(${events.checkOffDay}, ${gainedOn})::text from ${events} where ${isCheckOffOfTask}
        )
        else '{}'::text[]
      end`,
    })
    .from(tasks)
    .innerJoin(passages, eq(passages.id, tasks.listId))
    .innerJoin(quests, eq(quests.id, tasks.questId))
    .innerJoin(users, eq(users.id, quests.userId))
    .leftJoin(
      grimoireMembers,
      and(
        eq(grimoireMembers.questId, quests.id),
        eq(grimoireMembers.userId, user),
      ),
    )
    .where(
      and(grimoireOpenTo(user), taskOpenTo(user), isNotNull(tasks.taskNumber)),
    )
    .orderBy(
      asc(quests.createdAt),
      asc(quests.id),
      asc(passages.position),
      asc(tasks.position),
      asc(tasks.id),
    );
  return rows.flatMap((row) => {
    const questId = parseGrimoireId(row.questId);
    const list = PASSAGE_ID.safeParse(row.list).data;
    if (questId === undefined || list === undefined) {
      return [];
    }
    let cadence: Cadence | undefined;
    if (row.recurring) {
      cadence = cadenceOf(row.cadence);
    }
    return [
      {
        key: `${row.questId} ${row.number}`,
        quest: { id: questId, name: row.grimoireName },
        list,
        text: row.text,
        cadence,
        recurringSince: row.recurringSince ?? undefined,
        createdAt: row.createdAt,
        timeZone: row.timeZone,
        watchedFrom: row.watchedFrom,
        done: row.done,
        active: row.status === "active",
        checkOffDays: row.checkOffDays,
      },
    ];
  });
}

export { readTaskFacts };
