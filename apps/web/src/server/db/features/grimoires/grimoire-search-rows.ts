// The statement that a search across the user's grimoires sends.
import { and, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import type { GrimoireStatus } from "@/domain/grimoires/grimoire-status.ts";
import type { UserId } from "@/domain/ids.ts";
import { LIST_PASSAGE_KIND } from "@/domain/passages/passage.ts";
import { containsText } from "@/server/db/features/grimoires/contains-text.ts";
import { lastActive } from "@/server/db/features/grimoires/grimoire-activity.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
} from "@/server/db/features/grimoires/grimoire-sharing.ts";
import { totalsColumns } from "@/server/db/features/tallies/tally-reads.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import { secondsToMidnight } from "@/server/db/shared/grimoire-read-cache.ts";
import {
  dateInTimeZone,
  TASK_COLUMNS,
} from "@/server/db/shared/grimoire-today.ts";
import {
  grimoireOpenTo,
  tallyDayOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/db/tables/passages.ts";
import { tallyDays } from "@/server/db/tables/tallies.ts";
import { users } from "@/server/db/tables/users.ts";
import { TALLY_DAYS } from "@/shared/constants/tallies.ts";

// The most passages found by name, and the most tasks found by text.
const MAX_MATCHES = 200;

interface SearchRow {
  readonly quest: SharingRow & {
    readonly id: string;
    readonly name: string;
    readonly life: boolean;
    readonly status: GrimoireStatus;
    readonly createdAt: Date;
    readonly nextTaskNumber: number;
    readonly lastActive: Date;
    readonly now: Date;
    readonly today: string;
    readonly secondsLeft: number;
  };
  readonly list: typeof passages.$inferSelect | null;
  readonly isNamed: boolean | null;
  readonly task: typeof tasks.$inferSelect | null;
  readonly isFound: boolean | null;
  // A tally's totals, as totalsColumns gives them.
  readonly days: unknown;
  readonly sum: string | null;
}

// A row for each quest open to the user, by each of its passages that holds
// tasks or whose name matches, by each task of a passage with a matching task.
// The passages without a match are those that a task can move to.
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
  const today: SQL = sql`${open.today}`;
  const { days, sum } = totalsColumns(
    sql`${today} - ${TALLY_DAYS - 1}::int`,
    today,
  );
  const totals = db
    .select({ days: days.as("days"), sum: sum.as("sum") })
    .from(tallyDays)
    .where(
      and(
        eq(passages.type, "tally"),
        eq(tallyDays.listItemId, tasks.id),
        tallyDayOpenTo(user),
      ),
    )
    .as("totals");
  return await db
    .with(open, found)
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
      task: TASK_COLUMNS,
      isFound: sql<boolean>`${inArray(tasks.id, db.select({ id: found.id }).from(found))}`,
      days: totals.days,
      sum: totals.sum,
    })
    .from(open)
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
    .leftJoinLateral(totals, sql`true`)
    .orderBy(
      open.createdAt,
      open.id,
      passages.position,
      tasks.position,
      tasks.id,
    );
}

export type { SearchRow };
export { MAX_MATCHES, readSearchRows };
