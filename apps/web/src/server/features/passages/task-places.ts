// The places of a passage's tasks, as parts of one statement that starts with
// open_grimoire (openGrimoire in
// src/server/features/experience/check-off-parts.ts). The caller holds the
// grimoire's lock, so no other write changes the places until it ends. A
// statement must change each row in one place, so what a part saves in the task
// goes into the update that moves the others.
import { type SQL, sql } from "drizzle-orm";

// The id of the task that follows a tasks row in its passage, or null, for
// a returning clause or a select list of that table.
const NEXT_TASK: SQL = sql`(
  select following.id from tasks as following
  where following.passage_id = tasks.passage_id
    and following.position > tasks.position
  order by following.position, following.id
  limit 1
)`;

// The place that a task takes in the passage before the neighbour, or at the
// end when the neighbour isn't there. anchor holds the neighbour's place, which
// the task takes once it and those after it make room.
function placeBefore(
  passageId: SQL,
  neighbour: string | undefined,
): { readonly anchor: SQL; readonly position: SQL } {
  return {
    anchor: sql`
      anchor as (
        select position from tasks
        where id = ${neighbour ?? null}::uuid and passage_id = ${passageId}
      )
    `,
    position: sql`coalesce(
      (select position from anchor),
      (select max(position) + 1 from tasks where passage_id = ${passageId}),
      0
    )`,
  };
}

// Gives the task in ready its text, and makes room after it for count tasks
// from its place in ready.
function makeRoomAfter(text: string, count: number): SQL {
  return sql`
    update tasks
    set
      text = case when tasks.id = ready.id
        then ${text} else tasks.text end,
      position = case when tasks.id = ready.id
        then tasks.position
        else tasks.position + ${count}::integer end
    from ready
    where tasks.passage_id = ready.passage_id
      and (tasks.id = ready.id or tasks.position > ready.position)
  `;
}

export { makeRoomAfter, NEXT_TASK, placeBefore };
