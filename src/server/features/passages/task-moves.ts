// Moves of one task: to another place in its passage, or to another passage.
// Neither has an Undo.
import { sql } from "drizzle-orm";
import { LIST_PASSAGE_KIND } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { openGrimoire } from "@/server/features/experience/check-off-parts.ts";
import type { SavedChange } from "@/server/features/passages/passage-inverse.ts";
import {
  destinationGrimoire,
  isLocked,
  lockAndRelocate,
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
import {
  lockGrimoires,
  type PassageAddress,
} from "@/server/shared/db/grimoire-write-lock.ts";

// Moves a task among its passage's others: before the given one, or last. The
// tasks then have the places 0, 1, 2 and so on.
async function placeTask(
  tx: Transaction,
  user: UserId,
  { grimoireId, passageId }: PassageAddress,
  { id, before }: ChangeOf<"place">,
): Promise<RefusedChange | SavedChange> {
  if ((await lockGrimoires(tx, user, [grimoireId])) === "missing") {
    return "missing";
  }
  const { rows } = await tx.execute<{ version: number | null }>(sql`
    with open_grimoire as (${openGrimoire(user, grimoireId)}),
    task as (
      select id, position,
        row_number() over (order by position, id)::integer - 1 as place
      from tasks
      where passage_id = ${passageId} and grimoire_id = (select id from open_grimoire)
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
      where id = ${passageId} and grimoire_id = (select id from open_grimoire)
        and exists (select from target where place <> origin)
      returning version
    )
    select passage.version from target left join passage on true
    where target.place is not null
  `);
  const [row] = rows;
  if (row === undefined) {
    return "missing";
  }
  if (row.version === null) {
    return "unchanged";
  }
  return { version: row.version };
}

// Moves a task to another passage, whose grimoire must be Active and which has
// no task with the same text: before the given task there, or last. Saves the
// version of the passage it leaves.
async function moveTask(
  tx: Transaction,
  user: UserId,
  { grimoireId, passageId }: PassageAddress,
  change: ChangeOf<"move">,
): Promise<RefusedChange | DuplicateTask | SavedChange> {
  const { id, before } = change;
  const move = {
    source: grimoireId,
    destination: change.destinationGrimoire ?? grimoireId,
  };
  const task = sql`(tasks.id = ${id} and tasks.passage_id = ${passageId})`;
  const target = sql`(select id from target)`;
  const hasText = hasTextIn(change.destination, [
    sql`(select text from tasks where ${task})`,
  ]);
  const { anchor, position } = placeBefore(target, before);
  return await lockAndRelocate(
    () =>
      lockRelocation(tx, user, { ...move, tasks: task }, { needsActive: true }),
    async (locked) => {
      const { rows } = await tx.execute<{
        isLocked: boolean;
        version: number | null;
      }>(sql`
        with open_grimoire as (${openGrimoire(user, grimoireId)}),
        destination as (${destinationGrimoire(user, move)}),
        found as (
          select ${isLocked(locked)} as is_locked from tasks
          where ${task} and grimoire_id = (select id from open_grimoire)
        ),
        target as (
          select id, type from passages
          where id = ${change.destination} and id <> ${passageId}
            and grimoire_id = (select id from destination)
            and type in ${LIST_PASSAGE_KIND.options}
            and not exists (select from tasks where ${hasText})
        ),
        ${movingTasks(sql`
          ${task} and ${isLocked(locked)} and exists (select from target)
        `)},
        ${anchor},
        ${relocatedTasks({
          isChangingGrimoire: move.source !== move.destination,
          kind: sql`select type = 'task' as is_task from target`,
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
        select
          is_locked as "isLocked",
          (select version from passage where id = ${passageId}) as version
        from found
      `);
      const [row] = rows;
      if (row === undefined) {
        return "missing";
      }
      if (!row.isLocked) {
        return "unlocked";
      }
      if (change.destination === passageId) {
        return "unchanged";
      }
      if (row.version === null) {
        return (await findDuplicate(tx, user, hasText)) ?? "missing";
      }
      return { version: row.version };
    },
  );
}

export { moveTask, placeTask };
