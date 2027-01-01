import { and, eq, type SQL, sql } from "drizzle-orm";
import type { LabelId } from "@/domain/features/passages/label.ts";
import { LIST_PASSAGE_KIND, type PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { openGoal } from "@/server/features/experience/check-off-parts.ts";
import { labelNamed } from "@/server/features/passages/label-writes.ts";
import { SAVED_VERSION, type SavedChange } from "@/server/features/passages/passage-inverse.ts";
import {
  destinationGoal,
  lockRelocation,
  movingTasks,
  relocatedTasks,
} from "@/server/features/passages/passage-moves.ts";
import {
  type ChangeOf,
  type DuplicateTask,
  findDuplicate,
  hasTextIn,
  type RefusedChange,
} from "@/server/features/passages/task-changes.ts";
import { placeBefore } from "@/server/features/passages/task-places.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGoals, type PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { readStatement } from "@/server/shared/db/read-rows.ts";
import { goalLabels } from "@/server/shared/db/tables/goal-labels.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

async function placeTask(
  tx: Transaction,
  user: UserId,
  { goalId, passageId }: PassageAddress,
  { id, before }: ChangeOf<"place">,
): Promise<RefusedChange | SavedChange> {
  if ((await lockGoals(tx, user, [goalId])) === undefined) {
    return "missing";
  }
  const [row] = await readStatement(
    tx,
    SAVED_VERSION,
    (columns) => sql`
    with open_goal as (${openGoal(user, goalId)}),
    task as (
      select id, position,
        row_number() over (order by position, id)::integer - 1 as place
      from tasks
      where passage_id = ${passageId} and goal_id = (select id from open_goal)
    ),
    others as (
      select id, row_number() over (order by place)::integer - 1 as place
      from task where id <> ${id}
    ),
    target as (
      select
        task.place as origin,
        case when ${before === undefined}::boolean
          then (select count(*)::integer from others)
          else (select place from others where id = ${before ?? null}::uuid)
        end as place
      from task where id = ${id}
    ),
    arranged as (
      select ${id}::uuid as id, place from target
      union all
      select others.id, others.place + (others.place >= target.place)::integer
      from others cross join target
    ),
    moved as (
      update tasks set position = arranged.place
      from arranged
      where tasks.id = arranged.id
        and tasks.position <> arranged.place
        and exists (select from target where place <> origin)
    ),
    passage as (
      update passages set version = version + 1
      where id = ${passageId} and goal_id = (select id from open_goal)
        and exists (select from target where place <> origin)
      returning version
    )
    select ${columns} from target left join passage on true
    where target.place is not null
  `,
  );
  if (row === undefined) {
    return "missing";
  }
  if (row.version === null) {
    return "unchanged";
  }
  return { version: row.version };
}

/** The task's label in the goal that it moves to. A new goal may need the label. */
async function arrivingLabel(
  tx: Transaction,
  { source, destination }: { readonly source: GoalId; readonly destination: GoalId },
  { task, collection }: { readonly task: SQL; readonly collection: PassageId },
): Promise<LabelId | null> {
  const [label] = await tx
    .select({ id: goalLabels.id, name: goalLabels.name })
    .from(tasks)
    .innerJoin(goalLabels, eq(goalLabels.id, tasks.labelId))
    .innerJoin(passages, and(eq(passages.id, collection), eq(passages.goalId, destination)))
    .where(and(task, eq(tasks.goalId, source)));
  if (label === undefined) {
    return null;
  }
  return source === destination ? label.id : await labelNamed(tx, destination, label.name);
}

async function moveTask(
  tx: Transaction,
  user: UserId,
  { goalId, passageId }: PassageAddress,
  change: ChangeOf<"move"> & Partial<Pick<ChangeOf<"edit">, "text" | "label">>,
): Promise<RefusedChange | DuplicateTask | SavedChange> {
  const { id, before } = change;
  const move = {
    source: goalId,
    destination: change.destinationGoal ?? goalId,
  };
  const task = sql`(tasks.id = ${id} and tasks.passage_id = ${passageId})`;
  const target = sql`(select id from target)`;
  const { anchor, position } = placeBefore(target, before);
  const locked = await lockRelocation(tx, user, { ...move, tasks: task }, { needsActive: true });
  if (locked !== "locked") {
    return locked;
  }
  const labelId =
    change.label === undefined
      ? await arrivingLabel(tx, move, { task, collection: change.destination })
      : await labelNamed(tx, move.destination, change.label);
  const hasText = hasTextIn({ passageId: change.destination, labelId }, [
    change.text ?? sql`(select text from tasks where ${task})`,
  ]);
  const [row] = await readStatement(
    tx,
    SAVED_VERSION,
    (columns) => sql`
    with open_goal as (${openGoal(user, goalId)}),
    destination as (${destinationGoal(user, move)}),
    found as (
      select id from tasks
      where ${task} and goal_id = (select id from open_goal)
    ),
    target as (
      select id, type from passages
      where id = ${change.destination} and id <> ${passageId}
        and goal_id = (select id from destination)
        and type in ${LIST_PASSAGE_KIND.options}
        and not exists (select from tasks where ${hasText})
    ),
    ${movingTasks(sql`${task} and exists (select from target)`)},
    ${anchor},
    ${relocatedTasks({
      isChangingGoal: move.source !== move.destination,
      labelId,
      placed: sql`
        select id, ${target} as passage_id, ${position} as position
        from moving
        union all
        select tasks.id, passage_id, tasks.position + 1
        from tasks
          join anchor on tasks.position >= anchor.position
        where passage_id = ${target} and exists (select from moving)
      `,
    })},
    passage as (
      update passages set version = version + 1
      where id in (${passageId}, ${change.destination})
        and exists (select from moving)
      returning id, version
    )
    select ${columns} from found left join passage on passage.id = ${passageId}
  `,
  );
  if (row === undefined) {
    return "missing";
  }
  if (change.destination === passageId) {
    return "unchanged";
  }
  if (row.version === null) {
    return (await findDuplicate(tx, user, hasText)) ?? "missing";
  }
  return { version: row.version };
}

export { moveTask, placeTask };
