// The statement that a search across the user's grimoires sends.
import {
  and,
  eq,
  getTableColumns,
  inArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import type { GrimoireStatus } from "@/domain/features/grimoires/grimoire-status.ts";
import { LIST_PASSAGE_KIND } from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { containsText } from "@/server/features/grimoires/contains-text.ts";
import { lastActive } from "@/server/features/grimoires/grimoire-activity.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
} from "@/server/features/grimoires/grimoire-sharing.ts";
import { pendingColumn } from "@/server/features/grimoires/pending-invitation-reads.ts";
import { totalsColumns } from "@/server/features/tallies/tally-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { secondsToMidnight } from "@/server/shared/db/grimoire-read-cache.ts";
import {
  checkedOffOnDate,
  dateInTimeZone,
} from "@/server/shared/db/grimoire-today.ts";
import {
  grimoireOpenTo,
  tallyDayOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// The most passages found by name, and the most tasks found by text.
const MAX_MATCHES = 200;

interface SearchGrimoire extends SharingRow {
  readonly id: GrimoireId;
  readonly name: string;
  readonly life: boolean;
  readonly status: GrimoireStatus;
  readonly createdAt: Date;
  readonly nextTaskNumber: number;
  readonly lastActive: Date;
  readonly now: Date;
  readonly today: string;
  readonly secondsLeft: number;
}

interface SearchRow {
  // Null in the only row of a user with no open quest.
  readonly quest: SearchGrimoire | null;
  readonly list: typeof passages.$inferSelect | null;
  readonly isNamed: boolean | null;
  readonly task: typeof tasks.$inferSelect | null;
  readonly isFound: boolean | null;
  // A tally's totals, as totalsColumns gives them, or null without any.
  readonly days: unknown;
  readonly sum: string | null;
  // The user's invitations, as pendingColumn gives them.
  readonly pending: unknown;
}

// A row for each quest open to the user, by each of its passages that holds
// tasks or whose name matches, by each task of a passage with a matching task.
// The passages without a match are those that a task can move to. The rows
// start from the reader, so a user with no open quest still gets one row, with
// their invitations.
async function readSearchRows(
  user: UserId,
  search: string,
): Promise<SearchRow[]> {
  const db = getDb();
  const open = db.$with("open_quests").as(
    db
      .select({
        id: quests.id,
        name: quests.name,
        life: quests.life,
        status: quests.status,
        createdAt: quests.createdAt,
        nextTaskNumber: quests.nextTaskNumber,
        ownerId: SHARING_COLUMNS.ownerId,
        ownerName: SHARING_COLUMNS.ownerName.as("owner_name"),
        hasMembers: SHARING_COLUMNS.hasMembers.as("has_members"),
        lastActive: lastActive(user).as("last_active"),
        now: databaseInstant().mapWith(quests.createdAt).as("read_at"),
        today: dateInTimeZone(databaseInstant(), sql`${users.timeZone}`).as(
          "today",
        ),
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone).as(
          "seconds_left",
        ),
      })
      .from(quests)
      .innerJoin(users, eq(users.id, quests.userId))
      .where(grimoireOpenTo(user)),
  );
  const found = db.$with("found_tasks").as(
    db
      .select({ id: tasks.id, listId: tasks.listId })
      .from(tasks)
      .innerJoin(passages, eq(passages.id, tasks.listId))
      .innerJoin(open, eq(open.id, tasks.questId))
      .where(
        and(
          inArray(passages.type, LIST_PASSAGE_KIND.options),
          containsText(tasks.text, search),
        ),
      )
      .orderBy(
        open.createdAt,
        open.id,
        passages.position,
        tasks.position,
        tasks.id,
      )
      .limit(MAX_MATCHES),
  );
  const today: SQL<string> = sql<string>`${open.today}`;
  const { days, sum } = totalsColumns(
    sql`${today} - ${TALLY_DAYS - 1}::int`,
    today,
  );
  // One row for each tally of a found list that has a total on some date.
  const totals = db.$with("totals").as(
    db
      .select({
        tallyId: tallyDays.listItemId,
        days: days.as("days"),
        sum: sum.as("sum"),
      })
      .from(tallyDays)
      .innerJoin(tasks, eq(tasks.id, tallyDays.listItemId))
      .innerJoin(passages, eq(passages.id, tasks.listId))
      .innerJoin(open, eq(open.id, tallyDays.questId))
      .where(
        and(
          eq(passages.type, "tally"),
          inArray(tasks.listId, db.select({ id: found.listId }).from(found)),
          tallyDayOpenTo(user),
        ),
      )
      .groupBy(tallyDays.listItemId),
  );
  const readers = alias(users, "readers");
  return await db
    .with(open, found, totals)
    .select({
      quest: {
        id: open.id,
        name: open.name,
        life: open.life,
        status: open.status,
        createdAt: open.createdAt,
        nextTaskNumber: open.nextTaskNumber,
        ownerId: open.ownerId,
        ownerName: open.ownerName,
        hasMembers: open.hasMembers,
        lastActive: open.lastActive,
        now: open.now,
        today: sql<string>`${today}::text`,
        secondsLeft: open.secondsLeft,
      },
      list: passages,
      isNamed: sql<boolean | null>`${containsText(passages.name, search)}`,
      task: {
        ...getTableColumns(tasks),
        checkedOff: checkedOffOnDate(today).mapWith(Boolean),
      },
      isFound: sql<boolean>`${inArray(tasks.id, db.select({ id: found.id }).from(found))}`,
      days: totals.days,
      sum: totals.sum,
      pending: pendingColumn(user),
    })
    .from(readers)
    .leftJoin(open, sql`true`)
    .leftJoin(
      passages,
      and(
        eq(passages.questId, open.id),
        or(
          inArray(passages.type, LIST_PASSAGE_KIND.options),
          containsText(passages.name, search),
        ),
      ),
    )
    .leftJoin(
      tasks,
      and(
        eq(tasks.listId, passages.id),
        inArray(tasks.listId, db.select({ id: found.listId }).from(found)),
      ),
    )
    .leftJoin(totals, eq(totals.tallyId, tasks.id))
    .where(eq(readers.id, user))
    .orderBy(
      open.createdAt,
      open.id,
      passages.position,
      tasks.position,
      tasks.id,
    );
}

export type { SearchGrimoire, SearchRow };
export { MAX_MATCHES, readSearchRows };
