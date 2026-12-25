// Moves of tasks to another passage, grimoire or kind of passage, for a passage
// that moves or changes kind and for one task that moves. Each takes two
// statements. The first locks the grimoires and the tasks that may move. The
// second reads what it needs, checks it and saves everything, because the first
// can't see what another write saved while it waited.
import { type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { openGrimoire } from "@/server/features/experience/check-off-parts.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { unsavedFighters } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  CHECKED_OFF_NOW,
  dateInTimeZone,
} from "@/server/shared/db/grimoire-today.ts";
import {
  lockedGrimoires,
  peopleOf,
} from "@/server/shared/db/grimoire-write-lock.ts";

interface Relocation {
  // The grimoire that the tasks leave, and the one they go to, which may be the
  // same.
  readonly source: GrimoireId;
  readonly destination: GrimoireId;
  // The tasks rows that may move, as a condition.
  readonly tasks: SQL;
}

type RefusedMove = "missing" | "inactive";

// Locks the acting account, the grimoires and the tasks, and answers the ids of
// the tasks. "missing" when a grimoire is gone or isn't open to user, and
// "inactive" when the destination must be Active and isn't.
async function lockRelocation(
  tx: Transaction,
  user: UserId,
  { source, destination, tasks }: Relocation,
  { needsActive }: { readonly needsActive: boolean },
): Promise<readonly string[] | RefusedMove> {
  const grimoire = lockedGrimoires(tx, user, [source, destination]);
  const { rows } = await tx.execute<{
    isOpen: boolean;
    isActive: boolean;
    tasks: string[];
    fighters: UserId[];
  }>(sql`
    with grimoire as (${grimoire._.sql}),
    task as (
      select id, task_number from tasks
      where ${tasks} and grimoire_id = any(array(select id from grimoire))
      order by id
      for update
    )
    select
      exists (select from grimoire where id = ${source}) and exists (
        select from grimoire where id = ${destination}
      ) as "isOpen",
      exists (
        select from grimoire where id = ${destination} and status = 'active'
      ) as "isActive",
      array(select id::text from task) as tasks,
      ${unsavedFighters(
        peopleOf(
          [source, destination],
          sql`select task_number::text from task`,
        ),
      )} as fighters
  `);
  const [row] = rows;
  if (row?.isOpen !== true) {
    return "missing";
  }
  if (needsActive && !row.isActive) {
    return "inactive";
  }
  if (row.tasks.length > 0) {
    await saveEndedFights(tx, row.fighters);
  }
  return row.tasks;
}

// Locks what a relocation needs and saves it, given the ids of the locked
// tasks. save answers "unlocked", saving nothing, when another write put a
// task in the passage while the lock waited for the grimoire. This then does
// both again: the transaction holds the grimoire by now, so the lock finds
// every task.
async function lockAndRelocate<Saved>(
  lock: () => Promise<readonly string[] | RefusedMove>,
  save: (locked: readonly string[]) => Promise<Saved | "unlocked">,
): Promise<Saved | RefusedMove> {
  async function attempt(): Promise<Saved | RefusedMove | "unlocked"> {
    const locked = await lock();
    if (typeof locked === "string") {
      return locked;
    }
    return await save(locked);
  }
  const saved = await attempt();
  if (saved !== "unlocked") {
    return saved;
  }
  const savedAgain = await attempt();
  if (savedAgain === "unlocked") {
    throw new Error("The tasks to move could not be locked");
  }
  return savedAgain;
}

// The condition that a tasks row is among those that lockRelocation
// locked.
function isLocked(locked: readonly string[]): SQL {
  const ids = `{${locked.join(",")}}`;
  return sql`tasks.id = any(${ids}::uuid[])`;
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
        check_off_day = coalesce(events.check_off_day, (
          select ${dateInTimeZone(sql`events.gained_at`, sql`time_zone`)}
          from users where id = (select user_id from open_grimoire)
        ))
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

export {
  destinationGrimoire,
  isLocked,
  lockAndRelocate,
  lockRelocation,
  movingTasks,
  relocatedTasks,
};
