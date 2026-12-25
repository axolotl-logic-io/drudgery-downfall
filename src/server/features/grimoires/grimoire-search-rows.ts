// The statement that a search across the user's grimoires sends.

import { and, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import {
  LIST_PASSAGE_KIND,
  type Passage,
} from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TallyDay } from "@/domain/features/tallies/tally.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { containsText } from "@/server/features/grimoires/contains-text.ts";
import { lastActive } from "@/server/features/grimoires/grimoire-activity.ts";
import {
  SHARING_COLUMNS,
  type SharingRow,
} from "@/server/features/grimoires/grimoire-sharing.ts";
import {
  type PendingRows,
  pendingColumn,
} from "@/server/features/grimoires/pending-invitation-reads.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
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
import type { Row } from "@/server/shared/db/read-rows.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// The most passages found by name, and the most tasks found by text.
const MAX_MATCHES = 200;

const SEARCH_GRIMOIRE_FIELDS = {
  id: grimoires.id,
  name: grimoires.name,
  status: grimoires.status,
  createdAt: grimoires.createdAt,
  nextTaskNumber: grimoires.nextTaskNumber,
} as const;

interface SearchGrimoire
  extends SharingRow,
    Row<typeof SEARCH_GRIMOIRE_FIELDS> {
  readonly lastActive: Date;
  readonly now: Date;
  readonly today: LocalDate;
  readonly secondsLeft: number;
}

interface SearchRow {
  // Null in the only row of a user with no open grimoire.
  readonly grimoire: SearchGrimoire | null;
  readonly passage: Passage | null;
  readonly isNamed: boolean | null;
  readonly task: Task | null;
  readonly isFound: boolean | null;
  // A tally's totals, or null without any.
  readonly days: readonly TallyDay[] | null;
  readonly sum: string | null;
  // The user's invitations, in the first row only.
  readonly pending: PendingRows | null;
}

// A row for each grimoire open to the user, by each of its passages that holds
// tasks or whose name matches, by each task of a passage with a matching task.
// The passages without a match are those that a task can move to. The rows
// start from the reader, so a user with no open grimoire still gets one row,
// with their invitations.
async function readSearchRows(
  user: UserId,
  search: string,
): Promise<SearchRow[]> {
  const db = getDb();
  // The search needs more of each grimoire than OPEN_GRIMOIRES holds, such as
  // who shares it and its activity, so it has a part and a name of its own.
  const open = db.$with("searched_grimoires").as(
    db
      .select({
        ...SEARCH_GRIMOIRE_FIELDS,
        ownerId: SHARING_COLUMNS.ownerId,
        ownerName: SHARING_COLUMNS.ownerName.as("owner_name"),
        hasMembers: SHARING_COLUMNS.hasMembers.as("has_members"),
        lastActive: lastActive(user).as("last_active"),
        now: databaseInstant().mapWith(grimoires.createdAt).as("read_at"),
        today: dateInTimeZone(databaseInstant(), sql`${users.timeZone}`).as(
          "today",
        ),
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone).as(
          "seconds_left",
        ),
      })
      .from(grimoires)
      .innerJoin(users, eq(users.id, grimoires.userId))
      .where(grimoireOpenTo(user)),
  );
  const found = db.$with("found_tasks").as(
    db
      .select({ id: tasks.id, passageId: tasks.passageId })
      .from(tasks)
      .innerJoin(passages, eq(passages.id, tasks.passageId))
      .innerJoin(open, eq(open.id, tasks.grimoireId))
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
  // One row for each tally of a found passage that has a total on some date.
  const totals = db.$with("totals").as(
    db
      .select({
        tallyId: tallyDays.taskId,
        days: days.as("days"),
        sum: sum.as("sum"),
      })
      .from(tallyDays)
      .innerJoin(tasks, eq(tasks.id, tallyDays.taskId))
      .innerJoin(passages, eq(passages.id, tasks.passageId))
      .innerJoin(open, eq(open.id, tallyDays.grimoireId))
      .where(
        and(
          eq(passages.type, "tally"),
          inArray(
            tasks.passageId,
            db.select({ id: found.passageId }).from(found),
          ),
          tallyDayOpenTo(user),
        ),
      )
      .groupBy(tallyDays.taskId),
  );
  const readers = alias(users, "readers");
  return await db
    .with(open, found, totals)
    .select({
      grimoire: {
        id: open.id,
        name: open.name,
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
      passage: PASSAGE_FIELDS,
      isNamed: sql<boolean | null>`${containsText(passages.name, search)}`,
      task: {
        ...TASK_FIELDS,
        checkedOff: checkedOffOnDate(today),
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
        eq(passages.grimoireId, open.id),
        or(
          inArray(passages.type, LIST_PASSAGE_KIND.options),
          containsText(passages.name, search),
        ),
      ),
    )
    .leftJoin(
      tasks,
      and(
        eq(tasks.passageId, passages.id),
        inArray(
          tasks.passageId,
          db.select({ id: found.passageId }).from(found),
        ),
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
