import { desc, sql } from "drizzle-orm";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { InboxItem } from "@/domain/features/inbox/inbox-item.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { goalSuggestions } from "@/rules/features/goals/goal-suggestions.ts";
import { lastActive } from "@/server/features/goals/goal-activity.ts";
import { goalFields, toGoal } from "@/server/features/goals/goal-reads.ts";
import { SHARING_COLUMNS } from "@/server/features/goals/goal-sharing.ts";
import { pendingColumn, toPendingGoals } from "@/server/features/goals/pending-invitation-reads.ts";
import {
  HOME_GOALS_COLUMN,
  HOME_TASKS_COLUMN,
  homePartsColumn,
  itemRecordsColumn,
} from "@/server/features/home/home-item-reads.ts";
import { snoozesColumn } from "@/server/features/inbox/snooze-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { SOONEST_MIDNIGHT } from "@/server/shared/db/goal-read-cache.ts";
import { CLOCK, clock, OPEN_IDS, openGoals } from "@/server/shared/db/open-goals.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

interface GoalsPageRead {
  /** The goals with the newest activity come first. */
  readonly goals: readonly Goal[];
  /** At most one item for each active goal. */
  readonly suggestions: readonly InboxItem[];
  readonly pending: readonly PendingGoal[];
}

async function readGoalsPage(user: UserId): Promise<GoalsPageRead> {
  "use cache";
  return await withAppErrors(
    "readGoalsPage",
    async () => {
      const [row] = await getDb()
        .with(clock(), openGoals(user))
        .select({
          secondsLeft: SOONEST_MIDNIGHT,
          goalIds: sql<readonly GoalId[]>`array(${OPEN_IDS})`,
          shown: readRows({ ...goalFields(user), ...SHARING_COLUMNS }, (select) =>
            select
              .from(goals)
              .where(goalOpenTo(user))
              .orderBy(desc(lastActive(user)), desc(goals.id)),
          ),
          pending: pendingColumn(user),
          goals: HOME_GOALS_COLUMN,
          tasks: HOME_TASKS_COLUMN,
          parts: homePartsColumn(user),
          records: itemRecordsColumn(user),
          snoozes: snoozesColumn(user),
        })
        .from(CLOCK.table);
      if (row === undefined) {
        throw new Error("The Goals page's read came back empty");
      }
      keepRead(user, [...row.goalIds, ...row.pending.map(({ goalId }) => goalId)], {
        secondsLeft: row.secondsLeft ?? undefined,
        ownReads: ["snoozes"],
      });
      return {
        goals: row.shown.map((goal) => toGoal(user, goal)),
        // A suggestion doesn't depend on the usual order of the items.
        suggestions: goalSuggestions({ ...row, usualPlaces: [] }),
        pending: toPendingGoals(row.pending),
      };
    },
    user,
  );
}

export { readGoalsPage };
