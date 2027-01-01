import { and, asc, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import {
  LIST_PASSAGE_KIND,
  type ListPassage,
  type ListPassageKind,
} from "@/domain/features/passages/passage.ts";
import type { QuickAddGoal } from "@/domain/features/quick-add/quick-add.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { SHARING_COLUMNS, sharingOf } from "@/server/features/goals/goal-sharing.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { SOONEST_MIDNIGHT } from "@/server/shared/db/goal-read-cache.ts";
import { isActiveFor } from "@/server/shared/db/goal-status-for.ts";
import { clock, OPEN_GOALS, openGoals } from "@/server/shared/db/open-goals.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { keepRead } from "@/server/shared/db/read-cache.ts";
import { type Row, readRows, readWhen } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const MOVE_FIELDS = {
  id: goals.id,
  name: goals.name,
  nextTaskNumber: goals.nextTaskNumber,
  ...SHARING_COLUMNS,
} as const;

type MoveRow = Row<typeof MOVE_FIELDS> & {
  readonly active: boolean;
  readonly passages: readonly ListPassage[] | null;
};

interface MoveChoice extends MoveGoal {
  readonly passages: readonly ListPassage[];
}

interface MoveChoices {
  readonly choices: readonly MoveChoice[];
  readonly open: readonly GoalId[];
}

const PASSAGES: SQL<readonly ListPassage[]> = readRows(
  { ...PASSAGE_FIELDS, type: sql<ListPassageKind>`${passages.type}` },
  (select) =>
    select
      .from(passages)
      .where(and(eq(passages.goalId, goals.id), inArray(passages.type, LIST_PASSAGE_KIND.options)))
      .orderBy(asc(passages.position)),
);

const NEWEST_FIRST = [desc(goals.createdAt), asc(goals.id)] as const;

function movesColumn(user: UserId, current?: GoalId): SQL<readonly MoveRow[]> {
  const active = isActiveFor(user);
  const offered = current === undefined ? active : sql`${active} or ${goals.id} = ${current}`;
  return readRows({ ...MOVE_FIELDS, active, passages: readWhen(offered, PASSAGES) }, (select) =>
    select
      .from(goals)
      .where(goalOpenTo(user))
      .orderBy(...NEWEST_FIRST),
  );
}

function toMoveChoices(user: UserId, rows: readonly MoveRow[]): MoveChoices {
  return {
    choices: rows.flatMap(({ ownerId, ownerName, hasMembers, passages: held, ...goal }) => {
      if (held === null) {
        return [];
      }
      const sharing = sharingOf(user, { ownerId, ownerName, hasMembers });
      return [{ ...goal, passages: held, sharing }];
    }),
    open: rows.map(({ id }) => id),
  };
}

/** The goals that Quick Add offers, each with its own date. */
async function readActiveGoals(user: UserId): Promise<readonly QuickAddGoal[]> {
  "use cache";
  return await withAppErrors(
    "readActiveGoals",
    async () => {
      const active = isActiveFor(user);
      const rows = await getDb()
        .with(clock(), openGoals(user))
        .select({
          ...MOVE_FIELDS,
          active,
          passages: readWhen(active, PASSAGES),
          today: OPEN_GOALS.columns.today,
          secondsLeft: SOONEST_MIDNIGHT,
        })
        .from(goals)
        .innerJoin(OPEN_GOALS.table, eq(OPEN_GOALS.columns.id, goals.id))
        .orderBy(...NEWEST_FIRST);
      const { choices, open } = toMoveChoices(user, rows);
      keepRead(user, open, { secondsLeft: rows[0]?.secondsLeft ?? undefined });
      const dates = new Map(rows.map(({ id, today }) => [id, today]));
      return choices.flatMap(({ id, name, sharing, passages: held }) => {
        const today = dates.get(id);
        return today === undefined ? [] : [{ id, name, sharing, passages: held, today }];
      });
    },
    user,
  );
}

export { movesColumn, readActiveGoals, toMoveChoices };
