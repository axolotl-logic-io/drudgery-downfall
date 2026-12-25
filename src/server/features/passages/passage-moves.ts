// Moves of tasks to another passage, grimoire or kind of passage, for a passage
// that moves or changes kind and for one task that moves. The first statement
// locks the grimoires, and every write to a task or its tally days takes that
// lock. The later ones read what they need, check it and save everything, because
// the first can't see what another write saved while it waited.
import { and, eq, type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { openGrimoire } from "@/server/features/experience/check-off-parts.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { unsavedFighters } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  CHECKED_OFF_NOW,
  checkOffDay,
} from "@/server/shared/db/grimoire-today.ts";
import {
  lockedGrimoires,
  peopleOf,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

interface Relocation {
  // The grimoire that the tasks leave, and the one they go to, which may be the
  // same.
  readonly source: GrimoireId;
  readonly destination: GrimoireId;
  // The tasks rows that may move, as a condition.
  readonly tasks: SQL;
}

// Locks the acting account and the grimoires, and saves the ended fights that
// the tasks' check-offs count in. "missing" when a grimoire is gone or isn't
// open to user, and "inactive" when the destination must be Active and isn't.
async function lockRelocation(
  tx: Transaction,
  user: UserId,
  { source, destination, tasks: moving }: Relocation,
  { needsActive }: { readonly needsActive: boolean },
): Promise<"locked" | "missing" | "inactive"> {
  const grimoire = lockedGrimoires(tx, user, [source, destination]);
  const locked = await tx
    .with(grimoire)
    .select({ id: grimoire.id, status: grimoire.status })
    .from(grimoire);
  const statuses = new Map(locked.map(({ id, status }) => [id, status]));
  if (!(statuses.has(source) && statuses.has(destination))) {
    return "missing";
  }
  if (needsActive && statuses.get(destination) !== "active") {
    return "inactive";
  }
  const isMoving = and(eq(tasks.grimoireId, source), moving);
  const numbers = sql`select ${tasks.taskNumber}::text from ${tasks} where ${isMoving}`;
  const [found] = await tx
    .select({
      fighters: unsavedFighters(peopleOf([source, destination], numbers)),
    })
    .from(tasks)
    .where(isMoving)
    .limit(1);
  if (found !== undefined) {
    await saveEndedFights(tx, found.fighters);
  }
  return "locked";
}

// The tasks that a relocation moves, for its part named moving, with what they
// are before it. They keep their order in the numbers they take.
function movingTasks(condition: SQL): SQL {
  return sql`
    moving as (
      select
        id,
        position,
        task_number as number,
        ${CHECKED_OFF_NOW} as is_checked_off,
        row_number() over (order by position, id) as place
      from tasks
      where ${condition} and grimoire_id = (select id from open_grimoire)
    )
  `;
}

// The parts of one statement that moves the tasks in moving, with everything
// that belongs to them. The statement has these parts before them:
//
// - open_grimoire and destination, the grimoires that the tasks leave and go to
//   (openGrimoire);
// - moving (movingTasks).
//
// kind is a query for one row whose is_task tells whether the tasks go to a
// Tasks passage. placed is a query for the id, passage_id and position of each
// task to save, which can include tasks that only make room.
//
// A tally that goes to a Tasks passage takes the next number of the
// destination, and a task that becomes a tally loses its number, its repeat and
// its check-off: the check-off's event goes, and older ones stay in the
// grimoire. A task that changes grimoires takes a new number there, and its
// check-offs go with it. They keep their owner and times. Their calendar dates
// serve the moved task's streak, while fight replay uses where they were
// earned.
function relocatedTasks({
  isChangingGrimoire,
  kind,
  placed,
}: {
  readonly isChangingGrimoire: boolean;
  readonly kind: SQL;
  readonly placed: SQL;
}): SQL {
  return sql`
    kind as (${kind}),
    placed as (${placed}),
    renumbered as (
      select moving.id, row_number() over (order by place) as place
      from moving cross join kind
      where is_task and (${isChangingGrimoire}::boolean or number is null)
    ),
    numbers as (
      update grimoires
      set next_task_number = next_task_number
        + (select count(*)::integer from renumbered)
      where id = (select id from destination)
        and exists (select from renumbered)
      returning next_task_number as next
    ),
    numbered as (
      select
        id,
        next - (count(*) over () - place + 1)::integer as number
      from renumbered cross join numbers
    ),
    taken_back as (
      delete from events
      where id in (
        select distinct on (source) id from events
        where grimoire_id = (select id from open_grimoire)
          and event = 'checking-off'
          and source in (
            select number::text from moving cross join kind
            where is_checked_off and number is not null and not is_task
          )
        order by source, gained_at desc, id desc
      )
    ),
    totals as (
      update tally_days
      set grimoire_id = (select id from destination)
      where ${isChangingGrimoire}::boolean
        and grimoire_id = (select id from open_grimoire)
        and task_id = any(array(select id from moving))
    ),
    history as (
      update events
      set
        grimoire_id = (select id from destination),
        source = numbered.number::text,
        earned_grimoire_id = case when events.earned_source is null
          then events.grimoire_id else events.earned_grimoire_id end,
        earned_source = coalesce(events.earned_source, events.source),
        check_off_day = (
          select ${checkOffDay(sql`time_zone`)}
          from users where id = (select user_id from open_grimoire)
        )
      from moving join numbered on numbered.id = moving.id
      where ${isChangingGrimoire}::boolean
        and events.grimoire_id = (select id from open_grimoire)
        and events.event = 'checking-off'
        and events.source = moving.number::text
    ),
    task as (
      update tasks
      set
        passage_id = placed.passage_id,
        position = placed.position,
        grimoire_id = (select id from destination),
        task_number = case
          when moving.id is null then tasks.task_number
          when is_task then coalesce(numbered.number, moving.number)
        end,
        checked_off = checked_off and not is_converting,
        checked_off_on = case when not is_converting then checked_off_on end,
        recurring = recurring and not is_converting,
        recurring_since = case when not is_converting then recurring_since end,
        moved_at = case
          when ${isChangingGrimoire}::boolean and moving.id is not null
          then now() else moved_at
        end
      from placed
        left join moving on moving.id = placed.id
        left join numbered on numbered.id = placed.id
        cross join kind
        cross join lateral (
          select moving.id is not null
            and (moving.number is not null) <> is_task as is_converting
        ) as conversion
      where tasks.id = placed.id
    )
  `;
}

// The grimoire that the tasks go to, for the part named destination.
function destinationGrimoire(
  user: UserId,
  { source, destination }: Pick<Relocation, "source" | "destination">,
): SQL {
  if (source === destination) {
    return sql`select id, user_id from open_grimoire`;
  }
  return openGrimoire(user, destination);
}

export { destinationGrimoire, lockRelocation, movingTasks, relocatedTasks };
