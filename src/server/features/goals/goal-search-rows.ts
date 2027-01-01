import { and, eq, inArray, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import { LIST_PASSAGE_KIND, type Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { containsText } from "@/server/features/goals/contains-text.ts";
import { lastActive } from "@/server/features/goals/goal-activity.ts";
import { SHARING_COLUMNS, type SharingRow } from "@/server/features/goals/goal-sharing.ts";
import {
  type PendingRows,
  pendingColumn,
} from "@/server/features/goals/pending-invitation-reads.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { TASK_FIELDS } from "@/server/features/passages/task-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { secondsToMidnight } from "@/server/shared/db/goal-read-cache.ts";
import { goalStatusFor } from "@/server/shared/db/goal-status-for.ts";
import { checkedOffOnDate, dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import { goalOpenTo, isShownKind } from "@/server/shared/db/owner-scope.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const MAX_MATCHES = 200;

const SEARCH_GOAL_FIELDS = {
  id: goals.id,
  name: goals.name,
  createdAt: goals.createdAt,
  nextTaskNumber: goals.nextTaskNumber,
} as const;

interface SearchGoal extends SharingRow, Row<typeof SEARCH_GOAL_FIELDS> {
  readonly status: GoalStatus;
  readonly lastActive: Date;
  readonly now: Date;
  readonly secondsLeft: number;
}

interface SearchRow {
  readonly goal: SearchGoal | null;
  readonly passage: Passage | null;
  readonly isNamed: boolean | null;
  readonly task: Task | null;
  readonly isFound: boolean | null;
  readonly pending: PendingRows | null;
}

async function readSearchRows(user: UserId, search: string): Promise<SearchRow[]> {
  const db = getDb();
  const open = db.$with("searched_goals").as(
    db
      .select({
        ...SEARCH_GOAL_FIELDS,
        status: goalStatusFor(user).as("status"),
        ownerId: SHARING_COLUMNS.ownerId,
        ownerName: SHARING_COLUMNS.ownerName.as("owner_name"),
        hasMembers: SHARING_COLUMNS.hasMembers.as("has_members"),
        lastActive: lastActive(user).as("last_active"),
        now: databaseInstant().mapWith(goals.createdAt).as("read_at"),
        today: dateInTimeZone(databaseInstant(), sql`${users.timeZone}`).as("today"),
        secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone).as("seconds_left"),
      })
      .from(goals)
      .innerJoin(users, eq(users.id, goals.userId))
      .where(goalOpenTo(user)),
  );
  const found = db.$with("found_tasks").as(
    db
      .select({ id: tasks.id, passageId: tasks.passageId })
      .from(tasks)
      .innerJoin(passages, eq(passages.id, tasks.passageId))
      .innerJoin(open, eq(open.id, tasks.goalId))
      .where(
        and(inArray(passages.type, LIST_PASSAGE_KIND.options), containsText(tasks.text, search)),
      )
      .orderBy(open.createdAt, open.id, passages.position, tasks.position, tasks.id)
      .limit(MAX_MATCHES),
  );
  const today: SQL<string> = sql<string>`${open.today}`;
  const readers = alias(users, "readers");
  return await db
    .with(open, found)
    .select({
      goal: {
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
        secondsLeft: open.secondsLeft,
      },
      passage: PASSAGE_FIELDS,
      isNamed: sql<boolean | null>`${containsText(passages.name, search)}`,
      task: {
        ...TASK_FIELDS,
        checkedOff: checkedOffOnDate(today),
      },
      isFound: sql<boolean>`${inArray(tasks.id, db.select({ id: found.id }).from(found))}`,
      pending: pendingColumn(user),
    })
    .from(readers)
    .leftJoin(open, sql`true`)
    .leftJoin(
      passages,
      and(
        eq(passages.goalId, open.id),
        isShownKind(),
        or(inArray(passages.type, LIST_PASSAGE_KIND.options), containsText(passages.name, search)),
      ),
    )
    .leftJoin(
      tasks,
      and(
        eq(tasks.passageId, passages.id),
        inArray(tasks.passageId, db.select({ id: found.passageId }).from(found)),
      ),
    )
    .where(eq(readers.id, user))
    .orderBy(open.createdAt, open.id, passages.position, tasks.position, tasks.id);
}

export type { SearchGoal, SearchRow };
export { MAX_MATCHES, readSearchRows };
